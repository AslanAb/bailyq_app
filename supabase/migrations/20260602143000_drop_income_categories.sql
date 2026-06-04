-- Legacy view over public.categories (type = 'income'); app queries categories directly.
drop view if exists public.income_categories cascade;
