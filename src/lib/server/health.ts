import { sql } from "drizzle-orm";

/**
 * One query for the Today health card, so a check wakes Neon once. Reads health-pipeline's
 * `health` schema (sleep, resting HR, heart rate) and the owner's mirrored `sessions`.
 * `day` is the phone's day key and `tz` its zone; a night belongs to the day you woke up.
 */
export function summaryQuery(userId: string, day: string, tz: string) {
  return sql`
      with b as (
        select ((${day}::date)::timestamp at time zone ${tz}) as d0, ((${day}::date + 1)::timestamp at time zone ${tz}) as d1
      ),
      night as (
        select s.id, s.start_at, s.end_at from health.sleep_session s, b
        where s.end_at >= b.d0 and s.end_at < b.d1
        order by s.end_at - s.start_at desc limit 1
      ),
      stages as (
        select
          sum(extract(epoch from st.end_at - st.start_at)) filter (where st.stage not in ('awake', 'out_of_bed', 'awake_in_bed')) as asleep_s,
          sum(extract(epoch from st.end_at - st.start_at)) filter (where st.stage = 'deep') as deep_s,
          sum(extract(epoch from st.end_at - st.start_at)) filter (where st.stage = 'rem') as rem_s,
          count(*) as n
        from health.sleep_stage st join night on st.session_id = night.id
      ),
      rhr as (
        select value, observed_at from health.instant_sample
        where metric = 'resting_heart_rate' and observed_at > now() - interval '36 hours'
        order by observed_at desc limit 1
      ),
      last as (
        select id, kind, day, started_at, ended_at from public.sessions
        where user_id = ${userId} and source = 'guided' and ended_at >= started_at + interval '1 minute'
          and started_at > now() - interval '7 days'
        order by started_at desc limit 1
      ),
      hr as (
        select avg(i.value) as avg, max(i.value) as max from health.instant_sample i, last
        where i.metric = 'heart_rate' and i.observed_at between last.started_at and last.ended_at
      )
      select
        (select max(received_at) from health.ingest_batch) as last_payload_at,
        night.start_at as sleep_start, night.end_at as sleep_end,
        case when stages.n > 0 then stages.asleep_s else extract(epoch from night.end_at - night.start_at) end as asleep_s,
        case when stages.n > 0 then stages.deep_s end as deep_s,
        case when stages.n > 0 then stages.rem_s end as rem_s,
        rhr.value as rhr, rhr.observed_at as rhr_at,
        (select avg(value) from health.instant_sample where metric = 'resting_heart_rate' and observed_at > now() - interval '28 days') as rhr_avg28,
        last.id as s_id, last.kind as s_kind, last.day as s_day, last.started_at as s_start, last.ended_at as s_end,
        hr.avg as hr_avg, hr.max as hr_max
      from (select 1) one
        left join night on true left join stages on true left join rhr on true left join last on true left join hr on true
`;
}
