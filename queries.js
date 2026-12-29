// PostgreSQL 只返回匹配和聚合所需的列，不读取请求正文、IP、密钥或响应内容。
const cacheField = fields => `coalesce(${fields.map(f => `nullif(j #>> '{${f}}','')::bigint`).join(', ')}, 0)`;
const read = cacheField(['cache_read_tokens','cached_input_tokens','usage,cache_read_input_tokens',
  'usage,cache_read_tokens','cached_tokens','cache_tokens','usage,cached_tokens','usage,cache_tokens']);
const write = cacheField(['cache_creation_input_tokens','cache_creation_tokens','cache_write_tokens',
  'usage,cache_creation_input_tokens','usage,cache_creation_tokens','usage,cache_write_tokens']);

export const newapi = `select parsed.created_at as ts, parsed.type=2 as ok, channel_id as channel, token_id as kid,
    coalesce(nullif(trim(c.tag),''),nullif(trim(c.name),''),nullif(parsed.channel_name,''),'渠道 #'||channel_id) provider,
    coalesce(nullif(token_name,''),'Key #'||token_id,'未关联') label,
    coalesce(nullif(j->>'upstream_model_name',''),nullif(model_name,''),'未知模型') model,
    coalesce(prompt_tokens,0) raw, coalesce(completion_tokens,0) as output,
    coalesce(j->>'request_path','') !~* '/(images|live)(/|$)' as text_sample,
    ${read} hits, ${write} writes, use_time * 1000.0 as duration, nullif(j->>'frt','')::numeric as first
  from (
    select created_at,type,channel_id,channel_name,token_id,token_name,model_name,prompt_tokens,completion_tokens,use_time,
      case when ltrim(other) like '{%' then other::jsonb end j
    from logs where created_at >= $1 and created_at < $2 and type in (2,5)
    offset 0
  ) parsed left join channels c on c.id = parsed.channel_id`;

export const sub2api = `with events as (
  select created_at, true ok, api_key_id kid, account_id,
    coalesce(nullif(upstream_response_model,''),nullif(upstream_model,''),nullif(model,''),requested_model) model,
    input_tokens raw, output_tokens output, cache_read_tokens hits, cache_creation_tokens writes,
    duration_ms duration, first_token_ms first,
    image_count=0 and image_output_tokens=0 and coalesce(billing_mode,'') <> 'image'
      and coalesce(inbound_endpoint,'') not ilike '%live%' as text_sample
  from usage_logs where created_at >= to_timestamp($1) and created_at < to_timestamp($2)
  union all
  select created_at, false, api_key_id, null,
    coalesce(nullif(upstream_model,''),nullif(model,''),requested_model),0,0,0,0,duration_ms,null,false
  from ops_error_logs where created_at >= to_timestamp($1) and created_at < to_timestamp($2)
    and status_code >= 400 and not coalesce(is_count_tokens,false)
) select floor(extract(epoch from e.created_at))::bigint ts, ok, kid,
    coalesce(nullif(k.name,''),'Key #'||kid,'未关联') label, a.platform provider,
    coalesce(nullif(e.model,''),'未知模型') model, raw, output, hits, writes, duration, first, text_sample
  from events e left join api_keys k on k.id = e.kid
  left join accounts a on a.id = e.account_id`;
