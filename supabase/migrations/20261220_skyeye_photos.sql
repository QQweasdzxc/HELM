insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('skyeye-photos','skyeye-photos',false,5242880,array['image/jpeg']) on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg'];
drop policy if exists skyeye_photos_insert on storage.objects;
drop policy if exists skyeye_photos_select on storage.objects;
create policy skyeye_photos_insert on storage.objects for insert to authenticated with check(bucket_id='skyeye-photos' and (storage.foldername(name))[1]=auth.uid()::text and private.helm_feature_allowed(auth.uid(),'skyeye'));
create policy skyeye_photos_select on storage.objects for select to authenticated using(bucket_id='skyeye-photos' and private.helm_feature_allowed(auth.uid(),'skyeye'));
