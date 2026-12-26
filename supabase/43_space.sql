-- รันต่อจาก 42 : ลดพื้นที่ ดัชนีเลข Order ไม่จำเป็น (Quick Pay ใช้ตอนมีใบยกเลิกเท่านั้น) ไม่แตะข้อมูล
-- หลังจากนี้ถ้าต้องการคืนพื้นที่ค้าง ให้รันทีละบรรทัดนอก transaction : vacuum (full, analyze) public.sales_lines;
drop index if exists public.sales_lines_order_no_idx;
