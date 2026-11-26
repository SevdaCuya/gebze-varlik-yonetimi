set pagesize 100 linesize 200 feedback on echo off
prompt === 1. ASSETS TIF_CODE ANALYSIS ===
select count(*) as total_assets, count(distinct tif_code) as distinct_tif from assets;
select count(*) as count_default_tif from assets where tif_code = '255.02.01.01';
select tif_code, count(*) as cnt from assets group by tif_code order by cnt desc fetch first 10 rows only;

prompt === 2. TASINIR_CODES LEAF VALIDATION ===
select count(*) as leaf_codes from tasinir_codes where is_leaf = 1;
select count(*) as non_matching_tif from assets a left join tasinir_codes t on a.tif_code = t.code where t.code is null;
select count(*) as non_leaf_tif from assets a join tasinir_codes t on a.tif_code = t.code where t.is_leaf = 0;

prompt === 3. ASSETS FINANCIAL COLUMNS ===
select column_name, data_type, data_default, nullable
from user_tab_cols
where table_name = 'ASSETS'
  and column_name in ('ACQUISITION_COST', 'VALUE_INCREASE_COST', 'REVALUATION_AMOUNT',
                      'ACCUMULATED_DEPRECIATION', 'NET_BOOK_VALUE', 'ESTIMATED_VALUE',
                      'STATUS', 'LIFECYCLE_STATUS');

select count(*) as total,
       count(case when (nvl(acquisition_cost, 0) + nvl(value_increase_cost, 0) + nvl(revaluation_amount, 0) - nvl(accumulated_depreciation, 0)) = nvl(net_book_value, 0) then 1 end) as matches,
       count(case when net_book_value < 0 then 1 end) as negative_nbv
from assets;

prompt === 4. STATUS vs LIFECYCLE_STATUS ===
select status, lifecycle_status, count(*) as cnt
from assets
group by status, lifecycle_status
order by cnt desc;

prompt === 5. APPROVAL_COMMISSION_SIGNATURES ===
select count(*) as total_sigs, count(distinct approval_id) as distinct_approvals from approval_commission_signatures;
select column_name, data_type, nullable, data_default
from user_tab_cols
where table_name = 'APPROVAL_COMMISSION_SIGNATURES';

select count(*) as signed_before_request
from approval_commission_signatures s
join asset_approvals a on s.approval_id = a.id
where s.signed_at < a.requested_at;

select s.id, s.approval_id, s.signed_at, a.requested_at, s.signature_hash, s.signature_device_info, s.status
from approval_commission_signatures s
join asset_approvals a on s.approval_id = a.id
fetch first 5 rows only;

exit;
