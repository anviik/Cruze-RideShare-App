-- Migration 003: Add about_me to profiles
alter table profiles
  add column if not exists about_me text check (char_length(about_me) <= 300);
