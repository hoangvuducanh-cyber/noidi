-- Public bucket for voice clips: old Gemini ones are WAV, the pre-made Kokoro ones are MP3.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tts', 'tts', true, 5242880, array['audio/wav', 'audio/mpeg'])
on conflict (id) do update set allowed_mime_types = excluded.allowed_mime_types;
