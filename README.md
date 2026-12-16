# กองกลางรุ่น CE04 (CE04 Cashflow)

> **Class Fund & Cashflow Management Web Application** — เว็บแอปพลิเคชันสำหรับบริหารจัดการเงินกองกลางรุ่น CE04 บันทึกรายรับ-รายจ่ายพร้อมแนบรูปสลิป เช็กยอดเก็บเงินรายบุคคล นำเข้า/ส่งออกข้อมูล Excel และซิงก์สถานะการชำระเงินอัตโนมัติผ่าน Google Forms

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Storage-3ecf8e?logo=supabase)

---

## ฟีเจอร์หลัก (Key Features)

### 1. ภาพรวมการเงิน (`/`)
- **KPI Summary Cards:** แสดงยอดเงินคงเหลือปัจจุบัน, รายรับรวม, รายจ่ายรวม และยอดค้างชำระรวมทุกรอบแบบเรียลไทม์
- **จัดการรายรับ-รายจ่าย (CRUD):** เพิ่ม แก้ไข ลบ ค้นหา และกรองรายการ (ทั้งหมด / รายรับ / รายจ่าย)
- **แนบรูปสลิปโอนเงิน:** เลือกติ๊กแนบหรือไม่แนบสลิปได้ ระบบบีบอัดรูปฝั่ง Client อัตโนมัติก่อนอัปโหลดขึ้น **Supabase Storage** และกดดูรูปสลิปได้ทันที
- **ค้นหาสถานะรายบุคคล:** ค้นหายอดค้างชำระของสมาชิกด้วยเลขที่ รหัสนักศึกษา ชื่อ หรือชื่อเล่น พร้อมปุ่มคัดลอกข้อความแจ้งชำระและติ๊กจ่ายแล้ว
- **Import / Export Excel:** นำเข้ารายรับ-รายจ่ายจาก `.xlsx`/`.xls`/`.csv` พร้อมพรีวิวแก้ไขก่อนบันทึก และส่งออกรายงานการเงินหลายชีต

### 2. เช็กยอดเก็บเงินรายคน (`/tracking`)
- **จัดการรอบเก็บเงิน (Campaigns):** สร้าง แก้ไข และลบรอบเก็บเงินแต่ละรอบ พร้อมแถบความคืบหน้าและยอดค้างชำระ
- **เช็กยอด & ทวงยอดใน Line:** ติ๊กยืนยันการจ่าย/แก้ไขสถานะ, ดูสลิป และคัดลอกรายชื่อคนค้างจ่ายส่งใน Line ได้ในคลิกเดียว
- **เชื่อมต่อ Google Forms อัตโนมัติ (รายรอบ):** แต่ละรอบเก็บเงินสามารถผูกลิงก์ Google Form แยกกันได้ พร้อมตัวสร้างโค้ด **Google Apps Script** ที่จับคู่รหัสนักศึกษา/ชื่อ และดึงลิงก์รูปสลิปจาก Google Drive มาติ๊ก "จ่ายแล้ว" ใน Supabase ให้อัตโนมัติ
- **Export Excel ประจำรอบ:** ส่งออกตารางเช็กยอดพร้อมสรุปยอดจ่ายแล้ว/ค้างจ่ายเป็นไฟล์ `.xlsx`

### 3. จัดการสมาชิก (`/members`)
- **จัดการรายชื่อสมาชิก:** เพิ่ม แก้ไข ลบ ค้นหา และกรองตามเพศ (`ทั้งหมด / ชาย / หญิง`)
- **Smart Excel Import:** อ่านไฟล์รายชื่อจาก Excel/CSV โดยแสดงคอลัมน์ตรงตามไฟล์จริง พร้อมช่องปรับเพศและตรวจสอบรหัสนักศึกษาซ้ำก่อนนำเข้า
- **สำรองและล้างข้อมูล:** สำรองรายชื่อทั้งหมดเป็น `.xlsx` และล้างข้อมูลกลับเป็นค่าเริ่มต้นได้

---

## เทคโนโลยีที่ใช้ (Tech Stack)

| หมวดหมู่ | เครื่องมือ |
| :--- | :--- |
| **Framework & Language** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling & Icons** | Tailwind CSS v4, Lucide React, IBM Plex Sans Thai |
| **Database & Storage** | Supabase (PostgreSQL, REST API, Storage) |
| **Excel Processing** | SheetJS (`xlsx`) |
| **Automation** | Google Forms + Google Apps Script |

---

## โครงสร้างโปรเจกต์ (Project Structure)

```text
src/
├── app/
│   ├── layout.tsx                    # Root layout & ฟอนต์ภาษาไทย
│   ├── page.tsx                      # หน้าภาพรวมการเงิน (Dashboard)
│   ├── tracking/page.tsx             # หน้าเช็กยอดเก็บเงินรายคน
│   └── members/page.tsx              # หน้าจัดการรายชื่อสมาชิก
├── components/
│   ├── AppShell.tsx                  # โครงหลัก, Toast และแถบสถานะการซิงก์
│   ├── Navbar.tsx                    # แถบเมนูด้านบนและการแจ้งเตือนยอดค้าง
│   ├── SummaryCards.tsx              # การ์ดสรุปตัวเลขการเงิน 4 ช่อง
│   ├── StudentSearchBox.tsx          # กล่องค้นหาสถานะยอดค้างรายบุคคล
│   ├── TransactionModal.tsx          # ฟอร์มเพิ่ม/แก้ไขรายรับ-รายจ่าย + อัปโหลดสลิป
│   ├── CampaignModal.tsx             # ฟอร์มสร้าง/แก้ไขรอบเก็บเงิน + ลิงก์ Google Form
│   ├── MemberModal.tsx               # ฟอร์มเพิ่ม/แก้ไขข้อมูลสมาชิก
│   ├── GoogleFormModal.tsx           # ตัวสร้างโค้ด Apps Script เชื่อม Google Form รายรอบ
│   ├── ImportMembersModal.tsx        # หน้าต่างนำเข้ารายชื่อสมาชิกจาก Excel/CSV
│   ├── ImportTransactionsModal.tsx   # หน้าต่างนำเข้ารายรับ-รายจ่ายจาก Excel/CSV
│   └── SlipModal.tsx                 # หน้าต่างแสดงรูปสลิป (Supabase Storage & Google Drive)
├── context/
│   └── CashflowContext.tsx           # Global State, Optimistic UI & Supabase Sync
├── lib/
│   ├── supabase.ts                   # Supabase Client & Storage Upload/Delete
│   ├── db.ts                         # CRUD Service Layer สำหรับ 4 ตารางหลัก
│   ├── excel.ts                      # Parser, Template Generator & Multi-sheet Export
│   └── format.ts                     # จัดรูปแบบเงินบาท วันที่ไทย และข้อความแจ้งเตือน Line
└── types/
    └── database.ts                   # TypeScript Interfaces
```

---

## คู่มือการติดตั้งหลัง Clone Repo (Getting Started)

### สิ่งที่ต้องเตรียม (Prerequisites)
- **Node.js** เวอร์ชัน `20.x` ขึ้นไป และ `npm`
- บัญชี **[Supabase](https://supabase.com)** (ใช้ Free Tier ได้) *(หมายเหตุ: หากยังไม่ได้ตั้งค่า `.env.local` เว็บสามารถรันทดสอบแบบ Local ด้วย `localStorage` ได้อัตโนมัติ)*

---

### ขั้นตอนที่ 1: Clone โปรเจกต์และติดตั้ง Dependencies

```bash
git clone https://github.com/ntd-079/CE04-CashFlow.git
cd CE04-CashFlow
npm install
```

---

### ขั้นตอนที่ 2: ตั้งค่าฐานข้อมูลและ Storage บน Supabase

1. สร้างโปรเจกต์ใหม่บน [Supabase Dashboard](https://supabase.com/dashboard) (แนะนำเลือก Region เป็น **Southeast Asia - Singapore**)
2. ไปที่เมนู **SQL Editor** → **New query** แล้วรันคำสั่ง SQL ด้านล่างทั้งหมดในครั้งเดียว เพื่อสร้าง **4 ตารางหลัก**, **Storage Bucket `slips`** และกำหนดสิทธิ์การเข้าถึง:

```sql
-- ==========================================
-- 1. สร้าง 4 ตารางหลัก
-- ==========================================

create table if not exists members (
  id text primary key,
  order_no integer not null,
  student_id text not null,
  full_name text not null,
  nickname text not null default '-',
  gender text not null check (gender in ('male', 'female')),
  created_at timestamptz not null default now()
);

create table if not exists transactions (
  id text primary key,
  date text not null,
  iso_date date not null,
  title text not null,
  category text not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12, 2) not null,
  slip_label text,
  slip_url text,
  slip_file_name text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists campaigns (
  id text primary key,
  title text not null,
  short_title text not null,
  amount_per_person numeric(12, 2) not null,
  status text not null check (status in ('active', 'completed')) default 'active',
  google_form_url text,
  created_at timestamptz not null default now()
);

create table if not exists campaign_payments (
  campaign_id text not null references campaigns(id) on delete cascade,
  member_id text not null references members(id) on delete cascade,
  status text not null check (status in ('paid', 'unpaid')) default 'unpaid',
  paid_at text,
  slip_ref text,
  slip_url text,
  primary key (campaign_id, member_id)
);

-- กำหนดสิทธิ์ให้ Client เข้าถึงตารางได้ (สำหรับใช้งานผู้ดูแลคนเดียวโดยไม่มีหน้า Login)
alter table members disable row level security;
alter table transactions disable row level security;
alter table campaigns disable row level security;
alter table campaign_payments disable row level security;

grant usage on schema public to anon, authenticated;
grant all privileges on table members, transactions, campaigns, campaign_payments to anon, authenticated;

-- ==========================================
-- 2. สร้าง Storage Bucket สำหรับเก็บรูปสลิป
-- ==========================================

insert into storage.buckets (id, name, public)
values ('slips', 'slips', true)
on conflict (id) do update set public = true;

drop policy if exists "Allow public read slips" on storage.objects;
drop policy if exists "Allow public upload slips" on storage.objects;
drop policy if exists "Allow public update slips" on storage.objects;
drop policy if exists "Allow public delete slips" on storage.objects;

create policy "Allow public read slips"
on storage.objects for select
using (bucket_id = 'slips');

create policy "Allow public upload slips"
on storage.objects for insert
with check (bucket_id = 'slips');

create policy "Allow public update slips"
on storage.objects for update
using (bucket_id = 'slips');

create policy "Allow public delete slips"
on storage.objects for delete
using (bucket_id = 'slips');
```

> หาก Supabase แจ้งเตือนเรื่อง RLS ตอนกด Run ให้เลือก **Run without RLS**

---

### ขั้นตอนที่ 3: ตั้งค่า Environment Variables (`.env.local`)

คัดลอกไฟล์ `.env.example` เป็น `.env.local`:

```bash
cp .env.example .env.local
```

จากนั้นนำค่าจาก Supabase (**Project Settings → Data API & API Keys**) มาใส่ใน `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

> **ข้อควรระวัง:**
> - `NEXT_PUBLIC_SUPABASE_URL` ให้ใช้เฉพาะโดเมนหลัก (เช่น `https://xxxx.supabase.co`) **ไม่ต้องมี `/rest/v1/` ต่อท้าย**
> - ใช้ **Publishable key** (`sb_publishable_...`) หรือ **anon public key** ห้ามใช้ `service_role` / `secret key`
> - ไฟล์ `.env.local` ถูกกันไว้ใน `.gitignore` แล้ว ไม่ควรถูก Commit ขึ้น Git

---

### ขั้นตอนที่ 4: รันโปรเจกต์

```bash
npm run dev
```

เปิดเบราว์เซอร์ไปที่ [http://localhost:3000](http://localhost:3000) เพื่อเริ่มใช้งานได้เลย

---

### ขั้นตอนที่ 5 (ไม่บังคับ): เชื่อมต่อ Google Form เช็กยอดอัตโนมัติ

1. สร้างรอบเก็บเงินในเว็บพร้อมวางลิงก์ Google Form ของรอบนั้น
2. ไปที่หน้า **เช็กยอดเก็บเงินรายคน (`/tracking`)** → กดปุ่ม **"เชื่อม Google Form"** → กด **"คัดลอกโค้ดทั้งหมด"**
3. เปิดหน้าแก้ไข Google Form → จุดสามจุดมุมขวาบน (**⋮**) → **Apps Script** → วางโค้ดลงไปและกด **Save**
4. ทดสอบเชื่อมต่อด้วยการเลือกฟังก์ชัน `testConnection` แล้วกด **Run** (อนุญาตสิทธิ์เข้าถึง)
5. ไปที่เมนู **Triggers (⏰)** → **+ Add Trigger** → เลือกฟังก์ชัน `onFormSubmit`, Event source เป็น `From form`, Event type เป็น `On form submit` → กด **Save**

---

## คำสั่งที่ใช้บ่อย (Available Scripts)

| คำสั่ง | คำอธิบาย |
| :--- | :--- |
| `npm run dev` | รันเซิร์ฟเวอร์พัฒนา (`localhost:3000`) |
| `npm run lint` | ตรวจสอบโค้ดด้วย ESLint |
| `npm run build` | Build โปรเจกต์สำหรับ Production |
| `npm run start` | รัน Production Server หลัง Build |
