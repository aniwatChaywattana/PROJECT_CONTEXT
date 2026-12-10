# RMUTP Sci-ExchengeSkill

แพลตฟอร์มแลกเปลี่ยนทักษะและแนะแนวเพื่อนช่วยเพื่อนสำหรับนักศึกษาคณะวิทยาศาสตร์และเทคโนโลยี มทร.พระนคร (RMUTP)  
Peer-to-peer skill exchange, timed skill verification quiz (240 questions), rule-based mentor matching, session booking & chat, Q&A board, and community moderation — **เพื่อการเรียนรู้และแนะแนวเท่านั้น ไม่ใช่การรับจ้างทำการบ้าน (Learning & Mentoring Only)**.

---

## บัญชีทดลองใช้งาน (Demo Accounts)

| บทบาท (Role) | อีเมล (Email) | รหัสผ่าน (Password) |
| --- | --- | --- |
| นักศึกษา (Student) | `somchai.demo@mail.rmutp.ac.th` | `RmutpDemo2026!` |
| ผู้ดูแลระบบ (Admin) | `admin.cs@rmutp.ac.th` | `RmutpAdmin2026!` |

---

## ส่วนที่ 1: นำโค้ดขึ้น GitHub และเปิดทำต่อบนโน้ตบุ๊ก (GitHub Sync & Laptop Setup)

> **หมายเหตุสำหรับ Windows PowerShell:** ใช้ `npm.cmd` และ `npx.cmd` เพื่อหลีกเลี่ยงปัญหา PowerShell Execution Policy

### 1.1 นำโปรเจกต์จากเครื่อง PC ขึ้น GitHub (ทำครั้งแรก)

1. สร้าง Repository ใหม่บน [GitHub](https://github.com/new) (ไม่ต้องติ๊ก Add README / .gitignore) เช่น `rmutp-sci-exchengeskill`
2. เปิด PowerShell ในโฟลเดอร์โปรเจกต์ แล้วรันคำสั่ง:

```powershell
git status
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin master
```

*(ไฟล์ `.env` และ `prisma/dev.db` ถูกแยกไว้ใน `.gitignore` แล้ว จะไม่ถูกอัปโหลดขึ้น GitHub)*

### 1.2 ดึงโค้ดไปทำต่อบนโน้ตบุ๊ก (Clone & Setup on Laptop)

ติดตั้ง [Node.js (v20+)](https://nodejs.org/) และ [Git](https://git-scm.com/) บนโน้ตบุ๊ก จากนั้นเปิด PowerShell แล้วรัน:

```powershell
git clone https://github.com/<USERNAME>/<REPO_NAME>.git
cd <REPO_NAME>
Copy-Item .env.example .env
npm.cmd install
npx.cmd prisma db push
npm.cmd run db:seed
npm.cmd run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` ได้ทันที!

### 1.3 ซิงก์งานระหว่าง PC กับโน้ตบุ๊กในแต่ละวัน

```powershell
# ก่อนเริ่มแก้โค้ด (ดึงโค้ดล่าสุด)
git pull origin master

# หลังแก้โค้ดเสร็จ (บันทึกและส่งขึ้น GitHub)
git add .
git commit -m "Describe your changes"
git push origin master
```

---

## ส่วนที่ 2: Deploy ขึ้น Cloud ฟรีด้วย Vercel + Neon PostgreSQL (1-Click Free Cloud Deployment)

โปรเจกต์นี้รองรับ **Dual-Database อัตโนมัติ**:
- **บนเครื่อง Local (PC / โน้ตบุ๊ก):** `prisma/schema.prisma` คงไว้เป็น `provider = "sqlite"` เพื่อให้รัน `npm.cmd run dev` ได้ทันทีโดยไม่ต้องลง PostgreSQL
- **บน Cloud (Vercel):** ไฟล์ `vercel.json` จะสั่งรัน `npm run vercel-build` ซึ่งเรียก `scripts/use-postgres.mjs` เปลี่ยนเป็น `provider = "postgresql"` ให้เฉพาะตอน Build บน Vercel แล้วสร้างตาราง (`prisma db push`) พร้อม Seed ข้อสอบ 240 ข้อและข้อมูลตัวอย่างให้อัตโนมัติ

### ขั้นตอนการ Deploy (ฟรี 100%)

1. **สร้างฐานข้อมูล PostgreSQL ฟรีบน Neon (หรือ Supabase)**
   - ไปที่ [Neon](https://neon.tech) → Sign up / Log in → กด **Create Project** (เลือก Region ใกล้ไทย เช่น Singapore `ap-southeast-1`)
   - คัดลอก **Connection String** (รูปแบบ `postgresql://user:password@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`)

2. **นำเข้า Repository บน Vercel**
   - ไปที่ [Vercel](https://vercel.com) → **Add New… → Project** → เลือก Repository `RMUTP Sci-ExchengeSkill` จาก GitHub

3. **ตั้งค่า Environment Variables จำนวน 3 ค่าในหน้า Deploy ของ Vercel**

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | วาง PostgreSQL Connection String จาก Neon / Supabase (`postgresql://...?sslmode=require`) |
   | `SESSION_SECRET` | สตริงสุ่ม 64 ตัวอักษร hex (สร้างด้วยคำสั่งด้านล่าง) |
   | `COOKIE_SECURE` | `true` |

   สร้างค่า `SESSION_SECRET` แบบสุ่มใน PowerShell:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. **กด Deploy**
   - Vercel จะรัน `npm run vercel-build` อัตโนมัติตามลำดับ:
     1. `node scripts/use-postgres.mjs` — ตรวจสอบ `DATABASE_URL` และสลับ `prisma/schema.prisma` เป็น `postgresql`
     2. `prisma generate` — สร้าง Prisma Client สำหรับ PostgreSQL
     3. `prisma db push` — สร้างตารางทั้ง 14 โมเดลบนฐานข้อมูล Cloud
     4. `tsx prisma/seed.ts` — Seed หมวดหมู่ 4 หมวด, ทักษะหลัก 8 ทักษะ, **คลังข้อสอบ 240 ข้อ**, บัญชีทดลอง, นัดหมาย, แชท, Q&A และรายงานตัวอย่าง (Idempotent: Deploy ซ้ำไม่สร้างข้อมูลซ้ำ)
     5. `next build` — Build เว็บแอปสำหรับ Production

---

## ผลการตรวจสอบความเข้ากันได้กับ PostgreSQL (PostgreSQL Compatibility Notes)

จากการตรวจสอบไฟล์ทั้งหมดใน `src/app/api/`, `src/app/page.tsx`, `prisma/schema.prisma` และ `prisma/seed.ts`:

- **ใช้งานบน PostgreSQL ได้เต็มรูปแบบโดยไม่เกิด Error:** ทุก API route ใช้ Prisma Client query มาตรฐาน 100% ไม่มี raw SQL (`$queryRaw`/`$executeRaw`) หรือ syntax เฉพาะ SQLite
- **Schema & Seed พอร์ตได้สมบูรณ์:** ทั้ง 14 models และ 10 enums ใช้ชนิดข้อมูลมาตรฐานที่รองรับทั้ง SQLite และ PostgreSQL และ `prisma/seed.ts` ใช้ `upsert` ทั้งหมดจึงปลอดภัยเมื่อรันซ้ำทุกครั้งที่ Redeploy บน Vercel
- **Dynamic Rendering:** `src/app/page.tsx` กำหนด `export const dynamic = "force-dynamic"` ทำให้ `next build` ไม่ติดปัญหา static prerender และแสดงสถิติจริงจากฐานข้อมูลเสมอ
- **ข้อสังเกตเล็กน้อย (Minor Behavior Difference):** ใน `src/app/api/qna/route.ts` การค้นหาคำสำคัญ (`GET /api/qna?q=...`) ใช้ `{ contains: keyword }` โดยไม่ได้ใส่ `mode: "insensitive"` เพื่อคงความเข้ากันได้กับ SQLite ในเครื่อง Local ดังนั้นบน PostgreSQL การค้นหาคำภาษาอังกฤษในบอร์ด Q&A จะแยกตัวพิมพ์เล็ก-ใหญ่ (case-sensitive) ส่วนภาษาไทยทำงานเหมือนกันตามปกติ
