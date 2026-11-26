import oracledb

conn = oracledb.connect(user='varlik_app', password='GebzeVarlik2026', dsn='localhost:1521/FREEPDB1')
c = conn.cursor()

print('=== 1. ASSETS TIF_CODE ANALYSIS ===')
c.execute("SELECT COUNT(*), COUNT(DISTINCT tif_code) FROM assets")
total_assets, distinct_tifs = c.fetchone()
print(f"Total assets: {total_assets}, Distinct TIF codes: {distinct_tifs}")

c.execute("SELECT tif_code, count(*) FROM assets GROUP BY tif_code ORDER BY count(*) DESC FETCH FIRST 10 ROWS ONLY")
for r in c.fetchall():
    print("  ", r)

c.execute("SELECT count(*) FROM assets WHERE tif_code = '255.02.01.01'")
default_count = c.fetchone()[0]
print(f"Assets with '255.02.01.01': {default_count} ({default_count/total_assets*100:.2f}%)")

print('\n=== 2. TASINIR_CODES VALIDATION ===')
c.execute("SELECT count(*) FROM tasinir_codes WHERE is_leaf = 1")
print("Total leaf tasinir_codes:", c.fetchone()[0])

c.execute("SELECT count(*) FROM assets a LEFT JOIN tasinir_codes t ON a.tif_code = t.full_code WHERE t.full_code IS NULL")
print("Assets with tif_code NOT in tasinir_codes:", c.fetchone()[0])

c.execute("SELECT count(*) FROM assets a JOIN tasinir_codes t ON a.tif_code = t.full_code WHERE t.is_leaf = 0")
print("Assets with NON-LEAF tif_code in tasinir_codes:", c.fetchone()[0])

c.execute("SELECT a.tif_code, count(*) FROM assets a JOIN tasinir_codes t ON a.tif_code = t.full_code WHERE t.is_leaf = 0 GROUP BY a.tif_code")
for r in c.fetchall():
    print("   Non-leaf tif_code detail:", r)

print('\n=== 3. ASSETS FINANCIAL COLUMNS ===')
c.execute("""
    SELECT column_name, data_type, data_default, nullable
    FROM user_tab_cols
    WHERE table_name = 'ASSETS'
      AND column_name IN (
        'ACQUISITION_COST', 'VALUE_INCREASE_COST', 'REVALUATION_AMOUNT',
        'ACCUMULATED_DEPRECIATION', 'NET_BOOK_VALUE', 'ESTIMATED_VALUE',
        'STATUS', 'LIFECYCLE_STATUS'
      )
""")
for r in c.fetchall():
    print("  ", r)

# Check Net Book Value calculations on existing data
c.execute("""
    SELECT count(*),
           count(CASE WHEN (NVL(acquisition_cost, 0) + NVL(value_increase_cost, 0) + NVL(revaluation_amount, 0) - NVL(accumulated_depreciation, 0)) = NVL(net_book_value, 0) THEN 1 END) as matches,
           count(CASE WHEN net_book_value < 0 THEN 1 END) as negative_nbv
    FROM assets
""")
print("Net Book Value formula verification across assets (Total, Matches, Negative):", c.fetchone())

# Status vs Lifecycle Status
print('\n=== 4. STATUS vs LIFECYCLE_STATUS ===')
c.execute("SELECT status, lifecycle_status, count(*) FROM assets GROUP BY status, lifecycle_status ORDER BY count(*) DESC")
for r in c.fetchall():
    print("  ", r)

print('\n=== 5. APPROVAL_COMMISSION_SIGNATURES ===')
c.execute("SELECT count(*), count(DISTINCT approval_request_id) FROM approval_commission_signatures")
print("Total signatures, distinct approval_request_id:", c.fetchone())

c.execute("""
    SELECT column_name, data_type, nullable, data_default
    FROM user_tab_cols
    WHERE table_name = 'APPROVAL_COMMISSION_SIGNATURES'
""")
for r in c.fetchall():
    print("  ", r)

c.execute("""
    SELECT s.id, s.approval_request_id, s.signed_at, a.requested_at, s.signature_hash, s.signature_type, s.decision
    FROM approval_commission_signatures s
    JOIN approval_requests a ON s.approval_request_id = a.id
    FETCH FIRST 5 ROWS ONLY
""")
for r in c.fetchall():
    print("   Sample signature row:", r)

c.execute("""
    SELECT count(*)
    FROM approval_commission_signatures s
    JOIN approval_requests a ON s.approval_request_id = a.id
    WHERE s.signed_at < a.requested_at
""")
print("Signatures where signed_at < requested_at:", c.fetchone()[0])

conn.close()
