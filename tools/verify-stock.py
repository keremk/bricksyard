"""Recheck the generated catalog against local data only, without contacting any store.
Pass a directory with Rebrickable elements.csv and the observed Pick a Brick
HTML listing pages, named appears<set>_<page> or localtheme<set>_<page>.
"""
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path
from urllib.parse import parse_qs, urlparse
import csv, json, re, sys, html

root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1])
def read(path):
    with open(path,encoding='utf-8-sig',newline='') as fp:
        yield from csv.DictReader(fp)

reference=defaultdict(set)
for e in read(src/'elements.csv'):
    reference[e['element_id'],e['design_id']].add((e['part_num'],e['color_id']))

observations=defaultdict(set)
store_colors=defaultdict(set)
for row in read(root/'docs/sourcing/us-elements.csv'):
    if row['availability_us']=='available_now':
        observations['',row['element_id']].add((row['lego_design'],int(row['price_cents_us'])))
for path in src.iterdir():
    base=re.fullmatch(r'(?:appears|localtheme)(\d+)_(\d+)(?:\.html)?',path.name)
    if not base:
        continue
    text=path.read_text(encoding='utf-8')
    designs={}
    for card in text.split('data-test="pab-item"')[1:]:
        sku=re.search(r'/(\d+)\.jpg',card[:610])
        design=re.search(r'ID: (\d+)<',card)
        if sku and design:
            designs[sku[1]]=design[1]
            color=re.search(r'Color: </span>([^<]+)<',card)
            if color:
                store_colors[sku[1]].add(html.unescape(color[1]))
    for content in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>',text,re.S):
        doc=json.loads(content)
        if doc.get('@type')!='ItemList':
            continue
        for product in doc['itemListElement']:
            offer=product['offers']
            sku=str(product['sku'])
            if offer['availability']=='https://schema.org/InStock' and sku in designs:
                assert offer['priceCurrency']=='USD'
                price=int(Decimal(str(offer['price']))*100)
                observations[base[1],sku].add((designs[sku],price))

catalog={}
for r in read(root/'docs/sourcing/catalog.csv'):
    ident=r['element_id']
    assert ident not in catalog
    assert reference[ident,r['lego_design']]=={(r['rebrickable_part'],r['rebrickable_color'])},r
    query=parse_qs(urlparse(r['observed_source']).query)
    source=query.get('appearsIn',[''])[0]
    assert source or query.get('query')==[ident]
    assert (r['lego_design'],int(r['price_cents_us'])) in observations[source,ident],r
    if ident in store_colors:
        assert store_colors[ident]=={r['lego_color']}, r
    catalog[ident]=r
colors={(r['rebrickable_color'],c) for k,r in catalog.items() for c in store_colors[k]}
assert colors=={(r['rebrickable_color'],r['lego_color']) for r in catalog.values()}
print(f'Checked all {len(colors)} LEGO color labels against observed listings.')
bill=Counter()
estimate=0
for r in read(root/'output/alderwick/alderwick-sourcing.csv'):
    ident=r['element_id']
    assert r==dict(catalog[ident],quantity=r['quantity'])
    bill[ident]+=int(r['quantity'])
    estimate+=int(r['quantity'])*int(r['price_cents_us'])
order={r['elementId']:int(r['quantity']) for r in read(root/'output/alderwick/alderwick-pick-a-brick.csv')}
assert bill==order
print(f'Checked all {len(catalog)} observations against LEGO listing evidence and Rebrickable element mappings.')
print(f'Alderwick matches all {len(order)} order lines, {sum(bill.values())} pieces, estimated USD {estimate/100:.2f}.')
