import hashlib
import os
import re
from time import time

from fastapi import Depends, HTTPException, Request
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from database import get_db
from models import AssistantUsage


async def limit_ai(request: Request, db: Session = Depends(get_db)):
    if len(await request.body()) > 65536:
        raise HTTPException(413, "Request too large")
    client = request.client.host if request.client else "anonymous"
    if os.getenv("VERCEL") == "1":
        client = request.headers.get("x-forwarded-for", client).split(",")[0].strip()
    stamp = int(time())
    identity = hashlib.sha256(f"{stamp // 86400}:{client}".encode()).hexdigest()
    insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
    db.execute(delete(AssistantUsage).where(AssistantUsage.expires <= stamp))
    for name, period, limit in [(identity, 60, 5), (identity, 86400, 40), ("all", 86400, 200)]:
        expires = (stamp // period + 1) * period
        stmt = insert(AssistantUsage).values(
            bucket=f"{name}:{period}:{expires}", expires=expires, calls=1)
        stmt = stmt.on_conflict_do_update(
            index_elements=[AssistantUsage.bucket],
            set_={"calls": AssistantUsage.calls + 1},
            where=AssistantUsage.calls < limit)
        if db.execute(stmt).rowcount != 1:
            db.rollback()
            raise HTTPException(429, "Too many requests", headers={"Retry-After": str(expires-stamp)})
    db.commit()


FROST = {
    "ru": "До заката накройте чувствительные растения агроволокном на дугах. Опустите края до земли и закрепите, чтобы удержать тепло почвы. Горшки перенесите в защищённое место. Утром, когда потеплеет, проветрите укрытие. При сильном морозе одного укрытия может не хватить. Уточните ночной минимум и устойчивость вашей культуры.",
    "uz-Latn": "Quyosh botishidan oldin sovuqqa chidamsiz ekinlarni yoylar ustidan agrotola bilan yoping. Tuproq issiqligini saqlash uchun chetlarini yerga mahkamlang. Tuvaklarni pana joyga olib kiring. Ertalab havo isigach, qoplamani ochib shamollating. Qattiq sovuqda bitta qatlam yetmasligi mumkin. Kechasi kutilayotgan eng past haroratni va ekinning sovuqqa chidamliligini tekshiring.",
    "en": "Before sunset, place frost cloth over hoops above tender plants. Secure the edges to the ground to retain soil warmth. Move pots to shelter. Ventilate the cover when it warms up in the morning. A cover alone may not protect plants in a hard freeze. Check the overnight low and your crop’s cold tolerance."
}
UNAVAILABLE = {
    "ru": "Свободные ответы AI временно недоступны. Могу подсказать, когда следующий полив, сколько воды нужно за месяц или как защитить растения от заморозков.",
    "uz-Latn": "AI hozir erkin savollarga javob bera olmaydi. Keyingi sug‘orish, oylik suv ehtiyoji yoki ekinlarni sovuqdan himoyalash haqida so‘rang.",
    "en": "Open-ended AI answers are temporarily unavailable. Ask about the next irrigation, monthly water needs or protection against frost."
}


def offline_answer(locale, question):
    q = question.casefold()
    if re.search("мороз|замерз|замёрз|похолодан|frost|freez|cold snap|sovuq|ayoz|muzla", q):
        return {"source": "guide", "answer": FROST[locale],
                "link": "https://www.extension.arizona.edu/publication/frost-protection"}
    for topic, expression in [
        ("feed", "удобр|подкорм|fertili|o.g.it"),
        ("next", "когда|ближайш|следующ|when|next|qachon|navbatdagi|keyingi"),
        ("water", "вод|полив|water|irrigat|suv|sug.or"),
    ]:
        if re.search(expression, q):
            return {"source": "calculation", "topic": topic, "answer": UNAVAILABLE[locale]}
    return {"source": "offline", "answer": UNAVAILABLE[locale]}
