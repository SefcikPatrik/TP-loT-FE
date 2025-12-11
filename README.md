#🌿 VivaHydra – Frontend


# Frontend pre inteligentný systém automatickej obsluhy záhrady a domácnosti.

Tento repozitár obsahuje len frontend aplikácie.
Na plnú funkcionalitu je potrebný aj Django backend (REST API).

📦 Tech stack

⚛️ React + Next.js (app router, use client komponenty)

🟦 TypeScript

🎨 Tailwind CSS – utility-first štýlovanie

🧩 Lucide React – ikonky

🌐 Fetch API + vlastný helper (api.ts) pre volanie Django REST API

# ✅ Čo potrebuješ

🔧 Node.js (odporúčané: 18+)

📦 npm / yarn / pnpm (podľa preferencie)

🐍 Django backend bežiaci napr. na http://localhost:8000

🗄️ Databáza pre backend (po migráciách & seed-ovaní)


# 🚀 Rýchly štart

1. ⚙️ Vytvorenie .env z .env.example (NEZABUDNI)

V koreňovom priečinku je pripravený vzor konfigurácie:

cp .env.example .env.local
alebo podľa potreby:
cp .env.example .env


Potom otvor .env.local (alebo .env) a uprav hodnoty podľa svojho prostredia, napr.:

NEXT_PUBLIC_API_BASE_URL=http://localhost:8000


NEXT_PUBLIC_API_BASE_URL musí ukazovať na bežiaci Django backend.

# 3. 📥 Inštalácia závislostí

Použi svoj obľúbený package manager:

 npm
npm install

 alebo yarn
yarn install

 alebo pnpm
pnpm install

4. ▶️ Spustenie vývojového servera
 npm
npm run dev

 alebo yarn
yarn dev

 alebo pnpm
pnpm dev


Frontend potom beží na:

http://localhost:3000

🔙 Backend – čo musí bežať

Frontend očakáva Django REST API (napr. na http://localhost:8000), ktoré poskytuje endpointy ako:

/devices/

/device-groups/

/users/

…

1. 🧱 Migrácie databázy
python manage.py migrate


2. 🌱 Seed databázy (naplnenie testovacími dátami)

Ak máš prázdnu DB (alebo chceš demo dáta), spusti:

docker compose exec web python manage.py seed
