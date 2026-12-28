-- 66 : ที่เก็บส่วนตัวชั่วคราวของไฟล์ Export ที่เปิดใน Excel บน iPhone (ฟังก์ชัน xl) · ไม่มี policy = ผู้ใช้อ่านเขียนตรงไม่ได้
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('xl','xl',false,26214400,array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict(id) do nothing;
-- สำรอง : ลบไฟล์หมดอายุที่ยังค้าง ทุก 5 นาที เรียกเฉพาะเมื่อมีไฟล์ค้าง
select cron.schedule('xl-purge','*/5 * * * *',$$select net.http_get('https://psmbtsetllqhakqyxizd.supabase.co/functions/v1/xl/gc') where exists(select 1 from storage.objects where bucket_id='xl' and created_at<now()-interval '3 minutes')$$);
