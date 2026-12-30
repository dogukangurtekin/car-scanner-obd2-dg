"""Petrol Ofisi'nin herkese açık fiyat sayfasından il bazında benzin/motorin fiyatlarını fuel-prices.json'a yazar."""
import datetime
import json
import re
import sys
import urllib.request

URL = 'https://www.petrolofisi.com.tr/akaryakit-fiyatlari'
ROW = re.compile(r'<tr[^>]*data-disctrict-id="(\d{5})"[^>]*data-disctrict-name="([^"]+)"[^>]*>(.*?)</tr>', re.S)
PRICE = re.compile(r'class="with-tax">\s*([\d.,]+)\s*<')

# plaka sırasıyla il adları (sayfa Türkçe harf kullanmıyor)
NAMES = '''
ADANA, ADIYAMAN, AFYONKARAHİSAR, AĞRI, AMASYA, ANKARA, ANTALYA, ARTVİN, AYDIN, BALIKESİR, BİLECİK, BİNGÖL, BİTLİS, BOLU, BURDUR,
BURSA, ÇANAKKALE, ÇANKIRI, ÇORUM, DENİZLİ, DİYARBAKIR, EDİRNE, ELAZIĞ, ERZİNCAN, ERZURUM, ESKİŞEHİR, GAZİANTEP, GİRESUN,
GÜMÜŞHANE, HAKKARİ, HATAY, ISPARTA, MERSİN, İSTANBUL ANADOLU, İZMİR, KARS, KASTAMONU, KAYSERİ, KIRKLARELİ, KIRŞEHİR, KOCAELİ,
KONYA, KÜTAHYA, MALATYA, MANİSA, KAHRAMANMARAŞ, MARDİN, MUĞLA, MUŞ, NEVŞEHİR, NİĞDE, ORDU, RİZE, SAKARYA, SAMSUN, SİİRT, SİNOP,
SİVAS, TEKİRDAĞ, TOKAT, TRABZON, TUNCELİ, ŞANLIURFA, UŞAK, VAN, YOZGAT, ZONGULDAK, AKSARAY, BAYBURT, KARAMAN, KIRIKKALE, BATMAN,
ŞIRNAK, BARTIN, ARDAHAN, IĞDIR, YALOVA, KARABÜK, KİLİS, OSMANİYE, DÜZCE
'''.replace('\n', ' ').split(',')


def parse(page):
    by = {}
    for did, name, body in ROW.findall(page):
        # sütunlar: şehir, benzin 95, motorin, ...
        cells = re.findall(r'<td[^>]*>(.*?)</td>', body, re.S)
        vals = [float(m.group(1).replace(',', '.')) if (m := PRICE.search(c)) else None for c in cells[1:3]]
        plate = int(did[:3])  # ilk 3 hane plaka kodu
        if not 1 <= plate <= 81:
            continue
        europe = 'AVRUPA' in name  # İstanbul Avrupa ayrı satır: uygulamadaki kodu 934
        e = by.setdefault('934' if europe else str(plate), {'n': 'İSTANBUL AVRUPA' if europe else NAMES[plate - 1].strip(), 'b': [], 'm': []})
        for k, v in zip('bm', vals):
            if v:
                e[k].append(v)
    med = lambda a: sorted(a)[(len(a) - 1) // 2] if a else None
    return {k: {'n': v['n'], 'b': med(v['b']), 'm': med(v['m'])} for k, v in by.items() if v['b'] or v['m']}


def main():
    page = open(sys.argv[1], encoding='utf-8').read() if len(sys.argv) > 1 else \
        urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'obd2-panosu/1.0'}), timeout=60).read().decode('utf-8')
    prov = parse(page)
    prices = [x for v in prov.values() for x in (v['b'], v['m']) if x]
    if len(prov) < 75 or min(prices) < 10 or max(prices) > 1000:
        sys.exit(f'Sayfa biçimi değişmiş olabilir: {len(prov)} il')
    out = {'source': 'Petrol Ofisi', 'at': datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'), 'provinces': prov}
    with open('fuel-prices.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(len(prov), 'il')


if __name__ == '__main__':
    main()
