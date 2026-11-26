#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GEBZE-EKYS — 10.000 Satırlık Sentetik Varlık Veri Üreticisi
Belediye test ve kabul ekiplerinin toplu veri aktarımını, 
performansını ve arayüz tepkisini test edebilmesi için 10.000 adet 
mevzuata uygun, geçerli TİF yapraklı (is_leaf=1) sentetik kayıt üretir.

Üretilen formatlar:
- scripts/synthetic_assets_10k.csv (Kabul yükleme aracı için)
- scripts/synthetic_assets_10k.json (API testleri için)
"""

import csv
import json
import random
import os
from datetime import datetime, timedelta

# Geçerli Resmi TMY Yaprak Kodları (is_leaf = 1)
VALID_LEAF_TIF_CODES = [
    {"code": "255.02.01.01.02", "name": "Dizüstü Bilgisayarlar (Laptop)", "category": "DEMIRBAS"},
    {"code": "255.02.01.01.01", "name": "Masaüstü Bilgisayarlar", "category": "DEMIRBAS"},
    {"code": "255.02.02.01.01", "name": "Lazer Yazıcılar ve Çok Fonksiyonlu", "category": "DEMIRBAS"},
    {"code": "255.02.05.01.01", "name": "Ağ Sunucuları ve Rack Kabinetler", "category": "DEMIRBAS"},
    {"code": "255.03.01.01.01", "name": "Ahşap ve Metal Çalışma Masaları", "category": "DEMIRBAS"},
    {"code": "255.03.02.01.01", "name": "Ergonomik Büro Çalışma Koltukları", "category": "DEMIRBAS"},
    {"code": "255.03.03.01.01", "name": "Dosya ve Arşiv Dolapları", "category": "DEMIRBAS"},
    {"code": "254.01.01.01.01", "name": "Binek Hizmet Otomobilleri", "category": "TASIT"},
    {"code": "254.01.02.01.01", "name": "Hafif Ticari ve Çift Kabin Kamyonetler", "category": "TASIT"},
    {"code": "253.03.01.01.01", "name": "Dizel Kesintisiz Güç Jeneratörleri", "category": "MAKINE_CIHAZ"},
    {"code": "253.02.01.01.01", "name": "Atölye Torna ve Kaynak Makineleri", "category": "MAKINE_CIHAZ"},
    {"code": "255.08.01.01.01", "name": "Projeksiyon Cihazı ve Akıllı Tahtalar", "category": "DEMIRBAS"},
]

DEPARTMENTS = [
    {"name": "Bilgi İşlem Müdürlüğü", "loc": "Ana Hizmet Binası Kat: 3 No: 304"},
    {"name": "Fen İşleri Müdürlüğü", "loc": "Fen İşleri Şantiyesi ve Makine İkmal Sahası"},
    {"name": "Park ve Bahçeler Müdürlüğü", "loc": "Güzeller Parkı İdari Bina ve Fidanlık"},
    {"name": "Destek Hizmetleri Müdürlüğü", "loc": "Ana Hizmet Binası Zemin Kat Ambar"},
    {"name": "Zabıta Müdürlüğü", "loc": "Zabıta Karakolu ve Koordinasyon Merkezi"},
    {"name": "Temizlik İşleri Müdürlüğü", "loc": "Temizlik Şantiyesi ve Garaj"},
    {"name": "İmar ve Şehircilik Müdürlüğü", "loc": "Ana Hizmet Binası Kat: 2 No: 215"},
    {"name": "Mali Hizmetler Müdürlüğü", "loc": "Ana Hizmet Binası Kat: 1 Gelir Servisi"},
]

SUPPLIERS = [
    "Gebze Bilişim Teknolojileri A.Ş.",
    "Kocaeli Büro Mobilyaları San. Tic. Ltd.",
    "Anadolu Taşıt ve İş Makineleri A.Ş.",
    "Marmara Elektromekanik Endüstri Ltd.",
    "Doğu Marmara Donanım ve Ağ Sistemleri",
    "Metropol İkmal ve Tedarik Hizmetleri",
]

BRANDS_MODELS = [
    ("Dell", "Latitude 5540"),
    ("HP", "ProDesk 400 G7"),
    ("Lenovo", "ThinkPad T14 Gen 3"),
    ("Canon", "imageRUNNER ADVANCE"),
    ("Kelebek", "ErgoLine Çalışma Masası"),
    ("Bürotime", "Vision Toplantı Koltuğu"),
    ("Ford", "Transit Custom 320S"),
    ("Renault", "Megane Sedan Icon"),
    ("Aksa", "APD-110A Dizel Jeneratör"),
    ("Cisco", "Catalyst 9200L Switch"),
]

LIFECYCLE_STATUSES = ["KULLANIMDA", "KULLANIMDA", "KULLANIMDA", "KAYDEDILDI", "ZIMMETLENDI"]

def generate_assets(count=10000):
    start_date = datetime(2021, 1, 1)
    rows = []
    
    print(f"[SENTETİK VERİ] {count} adet kayıt üretiliyor...")
    for i in range(1, count + 1):
        tif = random.choice(VALID_LEAF_TIF_CODES)
        dept = random.choice(DEPARTMENTS)
        supplier = random.choice(SUPPLIERS)
        brand, model = random.choice(BRANDS_MODELS)
        status = random.choice(LIFECYCLE_STATUSES)
        
        days_offset = random.randint(0, 1800)
        acq_date = (start_date + timedelta(days=days_offset)).strftime("%Y-%m-%d")
        
        cost = round(random.uniform(2500.0, 480000.0), 2)
        
        barcode = f"GBZ-SYN-{i:06d}"
        code = f"SYN-AST-{i:06d}"
        serial_no = f"SN-{brand[:2].upper()}-{random.randint(10000000, 99999999)}"
        name = f"{brand} {model} - {tif['name']}"

        rows.append({
            "code": code,
            "barcode": barcode,
            "name": name,
            "category": tif["category"],
            "tif_code": tif["code"],
            "unit_name": dept["name"],
            "location_info": dept["loc"],
            "status": status,
            "lifecycle_status": status,
            "acquisition_cost": cost,
            "acquisition_date": acq_date,
            "supplier_name": supplier,
            "serial_number": serial_no,
            "brand": brand,
            "model": model,
        })
        
    return rows

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    csv_file = os.path.join(script_dir, "synthetic_assets_10k.csv")
    json_file = os.path.join(script_dir, "synthetic_assets_10k.json")
    
    assets = generate_assets(10000)
    
    # 1. CSV Kaydet
    fieldnames = [
        "code", "barcode", "name", "category", "tif_code", 
        "unit_name", "location_info", "status", "lifecycle_status",
        "acquisition_cost", "acquisition_date", "supplier_name", 
        "serial_number", "brand", "model"
    ]
    
    with open(csv_file, mode="w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(assets)
        
    print(f"[BAŞARILI] CSV oluşturuldu: {csv_file} ({os.path.getsize(csv_file) / (1024*1024):.2f} MB)")
    
    # 2. JSON Kaydet (İlk 1000 kayıt örnek veri paketi olarak)
    with open(json_file, mode="w", encoding="utf-8") as f:
        json.dump(assets[:1000], f, ensure_ascii=False, indent=2)
        
    print(f"[BAŞARILI] JSON örnek paketi oluşturuldu: {json_file}")
    print("[ÖZET] 10.000 kayıt, geçerli TMY yaprak kodları ve benzersiz barkodlarla hazırlandı.")

if __name__ == "__main__":
    main()
