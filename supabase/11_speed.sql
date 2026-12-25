-- รันต่อจาก 10 : ดัชนีสำหรับค้นรุ่นที่ยังไม่ได้จัด Product (หน้าแรก Admin)
create index if not exists sales_lines_models on public.sales_lines(file_date) include(model,brand,product_type,qty,status) where product_type in('DEVICE','IOT','GADGET/IOT');
