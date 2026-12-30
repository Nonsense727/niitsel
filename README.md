# Нийцэл

Хүн асуулгад хариулж, өөрийн үзэл бодлыг нэр дэвшигчдийн **эх сурвалжтай** үзэл бодолтой сэдэв бүрээр харьцуулдаг вэб систем.

> **Одоогийн байдал:** туршилтын хувилбар. Нам, нэр дэвшигч, ишлэл бүгд **зохиомол**. Сайт сонгууль бүрэн дуустал олон нийтэд хаалттай ([шалтгаан](docs/legal.md)).

Энэ бол цахим санал хураалт биш. Хэний төлөө санал өгөхийг зөвлөхгүй.

## Зарчим

1. **Хариулт хадгалахгүй.** Өгөгдлийн сан, лог, хаягийн мөрийн алинд ч үлдэхгүй.
2. **Нэгтгэсэн статистик гаргахгүй.** Санал асуулга болон хувирах боломжгүй байхаар хийсэн.
3. **Эх сурвалжгүй үзэл бодлыг тооцохгүй.** Дутуу бол дутуу гэж хэлнэ.
4. **Нийцлийг нээлттэй томьёогоор бодно.** Хиймэл оюун ухаан тооцоололд оролцохгүй ([аргачлал](docs/methodology.md)).
5. **Нэр дэвшигч бүрт нэг дүрэм.** Ижил асуулт, ижил томьёо, ижил загвар.

Эдгээрийг [`apps/api/tests`](apps/api/tests), [`apps/web/e2e`](apps/web/e2e) дахь тестүүд болон `make lint` кодын өөрчлөлт бүрд шалгадаг.

## Ажиллуулах

Хэрэгтэй зүйл: Node.js 26, pnpm, [uv](https://docs.astral.sh/uv/), PostgreSQL 18 (`brew install postgresql@18`).

```bash
make setup   # сангууд, өгөгдлийн сан, жишээ өгөгдөл, git hook
make dev     # вэб http://localhost:3000, API http://localhost:8000/api/docs
make check   # CI-ийн бүх шалгалт
make e2e     # хөтчийн тест
```

`make` гэж бичвэл бүх командыг харуулна.

## Бүтэц

| Зам | Юу байдаг |
|---|---|
| `apps/web` | Next.js 16, React 19, TypeScript 7, Tailwind 4 |
| `apps/api` | Python 3.14, FastAPI, SQLAlchemy, PostgreSQL 18 |
| `data/seeds/demo` | Зохиомол нам, нэр дэвшигч, асуулт, ишлэл |
| `docs` | [Архитектур](docs/architecture.md), [аргачлал](docs/methodology.md), [хууль](docs/legal.md), [дизайн](docs/design.md), [ажиллуулах заавар](docs/runbook.md), [замын зураг](docs/roadmap.md), [шийдвэрүүд](docs/adr) |
| `.claude` | Claude Code-ын дүрэм, скилл, хамгаалалт |

## Лиценз

Код: [AGPL-3.0](LICENSE). Өөрчилсөн хувилбарыг ажиллуулж байгаа хүн эх кодоо нээлттэй байлгах үүрэгтэй тул нийцлийн томьёог нууцаар өөрчлөх эрхгүй.

---

*In English:* niitsel compares a visitor's answers with the sourced policy stances of candidates in Mongolia. It stores no answers, publishes no aggregates and gives no voting advice. All people and parties in this repository are fictional. Diploma project, AGPL-3.0.
