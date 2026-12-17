insert into public.levels (code, position, vocabulary_target, title, is_published)
values
  ('A1.1', 1, 400, '{"en":"Beginner 1"}'::jsonb, true),
  ('A1.2', 2, 400, '{"en":"Beginner 2"}'::jsonb, true),
  ('A2.1', 3, 750, '{"en":"Elementary 1"}'::jsonb, true),
  ('A2.2', 4, 750, '{"en":"Elementary 2"}'::jsonb, true),
  ('B1.1', 5, 1250, '{"en":"Intermediate 1"}'::jsonb, true),
  ('B1.2', 6, 1250, '{"en":"Intermediate 2"}'::jsonb, true),
  ('B2.1', 7, 2250, '{"en":"Upper intermediate 1"}'::jsonb, true),
  ('B2.2', 8, 2250, '{"en":"Upper intermediate 2"}'::jsonb, true),
  ('C1.1', 9, 4000, '{"en":"Advanced 1"}'::jsonb, true),
  ('C1.2', 10, 4000, '{"en":"Advanced 2"}'::jsonb, true),
  ('C2.1', 11, 6000, '{"en":"Proficiency 1"}'::jsonb, true),
  ('C2.2', 12, 6000, '{"en":"Proficiency 2"}'::jsonb, true)
on conflict (code) do update
set position = excluded.position,
    vocabulary_target = excluded.vocabulary_target,
    title = excluded.title,
    is_published = excluded.is_published;

create or replace function public.submit_starter_placement(p_answers jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := auth.uid();
  correct_count integer := 0;
  question_count constant integer := 8;
  recommended_code text;
  recommended_id uuid;
  result_id uuid;
  expected_answers jsonb := '{
    "q1":"a",
    "q2":"c",
    "q3":"b",
    "q4":"a",
    "q5":"c",
    "q6":"b",
    "q7":"a",
    "q8":"c"
  }'::jsonb;
  question_key text;
  expected text;
  selected text;
  answer_results jsonb := '[]'::jsonb;
begin
  if learner is null then
    raise exception 'Authentication required';
  end if;

  if jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Answers must be provided as an object';
  end if;

  if (select count(*) from jsonb_object_keys(p_answers)) <> question_count
     or exists (
       select 1 from jsonb_object_keys(expected_answers) as keys(question_key)
       where not p_answers ? question_key
          or jsonb_typeof(p_answers -> question_key) <> 'string'
          or p_answers ->> question_key not in ('a', 'b', 'c')
     ) then
    raise exception 'Answer all placement questions with a valid option';
  end if;

  for question_key, expected in
    select keys.question_key, expected_answers ->> keys.question_key
    from jsonb_object_keys(expected_answers) as keys(question_key)
  loop
    selected := p_answers ->> question_key;
    correct_count := correct_count + case when selected = expected then 1 else 0 end;
    answer_results := answer_results || jsonb_build_array(
      jsonb_build_object('question', question_key, 'correct', selected = expected)
    );
  end loop;

  recommended_code := case
    when correct_count <= 3 then 'A1.1'
    when correct_count <= 6 then 'A1.2'
    else 'A2.1'
  end;

  select id into recommended_id
  from public.levels
  where code = recommended_code and is_published;

  if recommended_id is null then
    raise exception 'Placement curriculum is not available';
  end if;

  insert into public.placement_attempts (
    learner_id, completed_at, recommended_level_id, confidence, result
  )
  values (
    learner,
    now(),
    recommended_id,
    0.25,
    jsonb_build_object(
      'correctCount', correct_count,
      'questionCount', question_count,
      'answers', answer_results,
      'kind', 'starter_check'
    )
  )
  returning id into result_id;

  return result_id;
end;
$$;

revoke all on function public.submit_starter_placement(jsonb) from public, anon;
grant execute on function public.submit_starter_placement(jsonb) to authenticated;
