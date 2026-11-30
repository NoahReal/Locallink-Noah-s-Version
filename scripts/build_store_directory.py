"""Build frontend/public/data/empire-stores.json: an APPROXIMATE directory of Empire / Sobeys Inc. stores.

Towns are real and each banner's store count per province is a rough match for its real footprint, but store
positions are placed near town centres and are not real addresses. To use exact locations from OpenStreetMap
instead, run scripts/fetch_empire_stores_osm.py from a machine that can reach overpass-api.de; it writes the
same file format.

Usage:  python scripts/build_store_directory.py
"""
import json
import math
import random
from datetime import date
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "frontend" / "public" / "data" / "empire-stores.json"

# town, province, lat, lng, population (approximate), optional land sector for coastal metros:
# the compass bearing range (degrees) that points stay inside, so pins don't land in the water.
TOWNS = [
    # Nova Scotia
    ("Halifax", "NS", 44.6488, -63.5752, 240000, (180, 330)), ("Dartmouth", "NS", 44.6713, -63.5772, 100000, (0, 180)),
    ("Bedford", "NS", 44.7290, -63.6580, 40000, (230, 360)), ("Lower Sackville", "NS", 44.7760, -63.6780, 30000, None),
    ("Cole Harbour", "NS", 44.6720, -63.4840, 25000, (300, 420)), ("Tantallon", "NS", 44.6880, -63.8840, 8000, None),
    ("Truro", "NS", 45.3650, -63.2800, 23000, None), ("New Glasgow", "NS", 45.5870, -62.6450, 20000, None),
    ("Sydney", "NS", 46.1368, -60.1942, 30000, (90, 270)), ("Glace Bay", "NS", 46.1970, -59.9570, 19000, (150, 300)),
    ("North Sydney", "NS", 46.2070, -60.2520, 6000, (120, 260)), ("Antigonish", "NS", 45.6220, -61.9930, 8000, None),
    ("Port Hawkesbury", "NS", 45.6170, -61.3480, 3200, None), ("Amherst", "NS", 45.8340, -64.2120, 9500, None),
    ("Kentville", "NS", 45.0770, -64.4950, 6600, None), ("Wolfville", "NS", 45.0910, -64.3600, 5000, None),
    ("New Minas", "NS", 45.0700, -64.4500, 6000, None), ("Windsor", "NS", 44.9900, -64.1350, 3700, None),
    ("Bridgewater", "NS", 44.3770, -64.5180, 8800, None), ("Lunenburg", "NS", 44.3770, -64.3090, 2300, (270, 360)),
    ("Yarmouth", "NS", 43.8370, -66.1170, 6500, (0, 180)), ("Digby", "NS", 44.6200, -65.7590, 2000, (90, 230)),
    ("Middleton", "NS", 44.9420, -65.0690, 1800, None), ("Greenwood", "NS", 44.9710, -64.9330, 5000, None),
    ("Liverpool", "NS", 44.0390, -64.7180, 2500, (240, 360)), ("Shelburne", "NS", 43.7610, -65.3230, 1700, (240, 360)),
    ("Stellarton", "NS", 45.5560, -62.6600, 4200, None), ("Pictou", "NS", 45.6770, -62.7090, 3200, (180, 300)),
    ("Stewiacke", "NS", 45.1400, -63.3500, 1400, None), ("Enfield", "NS", 44.9330, -63.5410, 5000, None),
    ("Chester", "NS", 44.5420, -64.2390, 1500, (270, 400)), ("Inverness", "NS", 46.2280, -61.3050, 1400, (30, 180)),
    ("Baddeck", "NS", 46.1000, -60.7530, 800, (270, 400)), ("Springhill", "NS", 45.6510, -64.0560, 2600, None),
    ("Musquodoboit Harbour", "NS", 44.7900, -63.1500, 900, (300, 420)), ("Sheet Harbour", "NS", 44.9200, -62.5300, 800, (300, 420)),
    # New Brunswick
    ("Moncton", "NB", 46.0878, -64.7782, 80000, None), ("Dieppe", "NB", 46.0980, -64.6870, 28000, None),
    ("Riverview", "NB", 46.0610, -64.8050, 20000, None), ("Saint John", "NB", 45.2733, -66.0633, 70000, (300, 450)),
    ("Quispamsis", "NB", 45.4320, -65.9460, 19000, None), ("Rothesay", "NB", 45.3830, -66.0000, 12000, None),
    ("Fredericton", "NB", 45.9636, -66.6431, 63000, None), ("Oromocto", "NB", 45.8480, -66.4790, 9000, None),
    ("Bathurst", "NB", 47.6180, -65.6510, 12000, (90, 270)), ("Miramichi", "NB", 47.0290, -65.5010, 17500, None),
    ("Edmundston", "NB", 47.3730, -68.3250, 16500, None), ("Campbellton", "NB", 48.0050, -66.6730, 7000, (90, 270)),
    ("Sackville", "NB", 45.8960, -64.3680, 6100, None), ("Shediac", "NB", 46.2190, -64.5410, 7000, (90, 270)),
    ("Woodstock", "NB", 46.1520, -67.6010, 5300, None), ("Sussex", "NB", 45.7230, -65.5080, 4300, None),
    ("St. Stephen", "NB", 45.1930, -67.2770, 4500, (0, 90)), ("Grand Falls", "NB", 47.0470, -67.7390, 5200, None),
    ("Tracadie", "NB", 47.5130, -64.9180, 16000, (180, 360)), ("Caraquet", "NB", 47.7930, -64.9390, 4200, (90, 270)),
    ("Shippagan", "NB", 47.7440, -64.7070, 2600, (180, 300)), ("Richibucto", "NB", 46.6800, -64.8700, 1400, (180, 300)),
    ("Hampton", "NB", 45.5300, -65.8340, 4300, None), ("Florenceville-Bristol", "NB", 46.4430, -67.6160, 1600, None),
    ("Dalhousie", "NB", 48.0620, -66.3710, 3100, (150, 300)), ("Saint-Quentin", "NB", 47.5120, -67.3920, 2200, None),
    # Prince Edward Island
    ("Charlottetown", "PE", 46.2382, -63.1311, 38000, (270, 420)), ("Stratford", "PE", 46.2170, -63.0890, 10500, (0, 150)),
    ("Summerside", "PE", 46.3934, -63.7902, 15000, (330, 480)), ("Cornwall", "PE", 46.2270, -63.2180, 6000, None),
    ("Montague", "PE", 46.1660, -62.6480, 2000, None), ("Souris", "PE", 46.3540, -62.2540, 1100, (270, 420)),
    ("Kensington", "PE", 46.4330, -63.6380, 1600, None), ("O'Leary", "PE", 46.7090, -64.2360, 900, None),
    # Newfoundland and Labrador
    ("St. John's", "NL", 47.5615, -52.7126, 115000, (180, 330)), ("Mount Pearl", "NL", 47.5190, -52.8060, 23000, None),
    ("Paradise", "NL", 47.5330, -52.8720, 22000, None), ("Conception Bay South", "NL", 47.5070, -52.9950, 27000, (90, 270)),
    ("Corner Brook", "NL", 48.9510, -57.9520, 19000, (0, 200)), ("Gander", "NL", 48.9560, -54.6090, 12000, None),
    ("Grand Falls-Windsor", "NL", 48.9330, -55.6640, 14000, None), ("Carbonear", "NL", 47.7360, -53.2170, 4800, (180, 330)),
    ("Clarenville", "NL", 48.1620, -53.9660, 6300, (180, 360)), ("Stephenville", "NL", 48.5500, -58.5810, 6600, (0, 120)),
    ("Happy Valley-Goose Bay", "NL", 53.3020, -60.4140, 8100, (150, 330)), ("Labrador City", "NL", 52.9420, -66.9110, 7200, None),
    ("Marystown", "NL", 47.1670, -55.1500, 5300, None), ("Bay Roberts", "NL", 47.5990, -53.2640, 6000, (180, 330)),
    ("Deer Lake", "NL", 49.1740, -57.4270, 5000, None), ("Lewisporte", "NL", 49.2470, -55.0490, 3300, (150, 300)),
    ("Bonavista", "NL", 48.6510, -53.1150, 3200, (90, 270)), ("Placentia", "NL", 47.2420, -53.9620, 3300, None),
    ("Torbay", "NL", 47.6600, -52.7320, 8000, (180, 300)), ("Botwood", "NL", 49.1420, -55.3480, 2900, (150, 300)),
    ("Twillingate", "NL", 49.6510, -54.7630, 2100, None), ("Port aux Basques", "NL", 47.5720, -59.1370, 3800, (0, 90)),
    ("St. Anthony", "NL", 51.3720, -55.5960, 2200, None), ("Harbour Grace", "NL", 47.7050, -53.2140, 2900, (180, 330)),
    # Quebec
    ("Montréal", "QC", 45.5200, -73.6100, 1780000, None), ("Laval", "QC", 45.5700, -73.7300, 440000, None),
    ("Longueuil", "QC", 45.5310, -73.5180, 255000, (0, 180)), ("Brossard", "QC", 45.4600, -73.4650, 90000, None),
    ("Québec", "QC", 46.8139, -71.2350, 550000, (180, 360)), ("Lévis", "QC", 46.7380, -71.2470, 150000, (90, 270)),
    ("Gatineau", "QC", 45.4770, -75.7010, 290000, (270, 450)), ("Sherbrooke", "QC", 45.4042, -71.8929, 175000, None),
    ("Trois-Rivières", "QC", 46.3430, -72.5430, 140000, (270, 450)), ("Saguenay", "QC", 48.4280, -71.0680, 145000, None),
    ("Terrebonne", "QC", 45.7000, -73.6470, 120000, None), ("Repentigny", "QC", 45.7420, -73.4500, 86000, None),
    ("Saint-Jérôme", "QC", 45.7800, -74.0040, 80000, None), ("Blainville", "QC", 45.6700, -73.8800, 60000, None),
    ("Mirabel", "QC", 45.6500, -74.0830, 60000, None), ("Saint-Jean-sur-Richelieu", "QC", 45.3070, -73.2620, 98000, None),
    ("Granby", "QC", 45.4000, -72.7330, 70000, None), ("Drummondville", "QC", 45.8830, -72.4830, 80000, None),
    ("Saint-Hyacinthe", "QC", 45.6300, -72.9570, 58000, None), ("Châteauguay", "QC", 45.3800, -73.7500, 50000, None),
    ("Vaudreuil-Dorion", "QC", 45.4000, -74.0330, 43000, None), ("Shawinigan", "QC", 46.5670, -72.7500, 50000, None),
    ("Victoriaville", "QC", 46.0500, -71.9670, 48000, None), ("Rimouski", "QC", 48.4490, -68.5240, 49000, (90, 270)),
    ("Rouyn-Noranda", "QC", 48.2400, -79.0170, 42000, None), ("Val-d'Or", "QC", 48.1000, -77.7830, 33000, None),
    ("Sept-Îles", "QC", 50.2170, -66.3830, 25000, (270, 450)), ("Baie-Comeau", "QC", 49.2170, -68.1500, 21000, (270, 450)),
    ("Alma", "QC", 48.5500, -71.6500, 31000, None), ("Joliette", "QC", 46.0170, -73.4500, 21000, None),
    ("Sorel-Tracy", "QC", 46.0330, -73.1170, 35000, None), ("Thetford Mines", "QC", 46.1000, -71.3000, 26000, None),
    ("Saint-Georges", "QC", 46.1170, -70.6670, 33000, None), ("Rivière-du-Loup", "QC", 47.8330, -69.5330, 20000, (90, 270)),
    ("Magog", "QC", 45.2670, -72.1500, 28000, None), ("Matane", "QC", 48.8500, -67.5330, 14000, (90, 270)),
    ("Gaspé", "QC", 48.8330, -64.4830, 15000, None), ("Amos", "QC", 48.5670, -78.1170, 13000, None),
    ("Roberval", "QC", 48.5170, -72.2330, 10000, None), ("Sainte-Agathe-des-Monts", "QC", 46.0500, -74.2830, 11000, None),
    ("Mont-Laurier", "QC", 46.5500, -75.5000, 14000, None), ("Montmagny", "QC", 46.9830, -70.5500, 11000, None),
    ("La Malbaie", "QC", 47.6500, -70.1500, 8000, None), ("Cowansville", "QC", 45.2000, -72.7500, 14000, None),
    ("Lachute", "QC", 45.6500, -74.3330, 14000, None), ("Salaberry-de-Valleyfield", "QC", 45.2500, -74.1330, 42000, None),
    ("Sainte-Marie", "QC", 46.4500, -71.0330, 14000, None), ("Dolbeau-Mistassini", "QC", 48.8830, -72.2330, 14000, None),
    ("Saint-Lazare", "QC", 45.4000, -74.1330, 22000, None), ("Boisbriand", "QC", 45.6170, -73.8330, 28000, None),
    ("Mascouche", "QC", 45.7500, -73.6000, 51000, None), ("Chambly", "QC", 45.4500, -73.2830, 31000, None),
    # Ontario
    ("Toronto", "ON", 43.7200, -79.4000, 2790000, (270, 450)), ("Mississauga", "ON", 43.5890, -79.6441, 720000, (270, 400)),
    ("Brampton", "ON", 43.7315, -79.7624, 650000, None), ("Markham", "ON", 43.8561, -79.3370, 340000, None),
    ("Vaughan", "ON", 43.8361, -79.4983, 320000, None), ("Richmond Hill", "ON", 43.8828, -79.4403, 200000, None),
    ("Oakville", "ON", 43.4675, -79.6877, 215000, (270, 400)), ("Burlington", "ON", 43.3255, -79.7990, 185000, (240, 400)),
    ("Hamilton", "ON", 43.2557, -79.8711, 570000, (90, 270)), ("Oshawa", "ON", 43.8971, -78.8658, 175000, (270, 450)),
    ("Whitby", "ON", 43.8975, -78.9429, 140000, (270, 450)), ("Ajax", "ON", 43.8509, -79.0204, 125000, (270, 450)),
    ("Pickering", "ON", 43.8384, -79.0868, 100000, (270, 450)), ("Newmarket", "ON", 44.0592, -79.4613, 90000, None),
    ("Aurora", "ON", 44.0065, -79.4504, 63000, None), ("Milton", "ON", 43.5183, -79.8774, 135000, None),
    ("Ottawa", "ON", 45.3800, -75.7000, 1020000, None), ("Kanata", "ON", 45.3089, -75.8987, 120000, None),
    ("Orléans", "ON", 45.4680, -75.5160, 110000, (90, 270)), ("Kingston", "ON", 44.2312, -76.4860, 135000, (300, 450)),
    ("London", "ON", 42.9849, -81.2453, 420000, None), ("Kitchener", "ON", 43.4516, -80.4925, 260000, None),
    ("Waterloo", "ON", 43.4643, -80.5204, 120000, None), ("Cambridge", "ON", 43.3616, -80.3144, 140000, None),
    ("Guelph", "ON", 43.5448, -80.2482, 145000, None), ("St. Catharines", "ON", 43.1594, -79.2469, 135000, (90, 270)),
    ("Niagara Falls", "ON", 43.0896, -79.0849, 95000, (180, 330)), ("Windsor", "ON", 42.2800, -83.0000, 230000, (90, 240)),
    ("Sarnia", "ON", 42.9745, -82.4066, 72000, (30, 180)), ("Barrie", "ON", 44.3894, -79.6903, 155000, (180, 360)),
    ("Sudbury", "ON", 46.4917, -80.9930, 165000, None), ("Thunder Bay", "ON", 48.3809, -89.2477, 108000, (180, 330)),
    ("Sault Ste. Marie", "ON", 46.5219, -84.3461, 73000, (0, 120)), ("North Bay", "ON", 46.3091, -79.4608, 52000, None),
    ("Peterborough", "ON", 44.3091, -78.3197, 85000, None), ("Belleville", "ON", 44.1628, -77.3832, 55000, (300, 450)),
    ("Cornwall", "ON", 45.0213, -74.7303, 47000, (270, 450)), ("Brantford", "ON", 43.1394, -80.2644, 105000, None),
    ("Orillia", "ON", 44.6082, -79.4197, 33000, None), ("Owen Sound", "ON", 44.5690, -80.9406, 22000, (90, 270)),
    ("Collingwood", "ON", 44.5008, -80.2169, 24000, (90, 270)), ("Huntsville", "ON", 45.3269, -79.2168, 21000, None),
    ("Bracebridge", "ON", 45.0388, -79.3076, 17000, None), ("Midland", "ON", 44.7501, -79.8877, 17000, (90, 270)),
    ("Cobourg", "ON", 43.9594, -78.1677, 20000, (270, 450)), ("Lindsay", "ON", 44.3501, -78.7400, 22000, None),
    ("Brockville", "ON", 44.5895, -75.6843, 22000, (270, 450)), ("Pembroke", "ON", 45.8268, -77.1104, 14000, (180, 330)),
    ("Hawkesbury", "ON", 45.6077, -74.6047, 10000, (90, 270)), ("Smiths Falls", "ON", 44.9047, -76.0213, 9000, None),
    ("Perth", "ON", 44.8993, -76.2486, 6000, None), ("Carleton Place", "ON", 45.1336, -76.1460, 12500, None),
    ("Arnprior", "ON", 45.4351, -76.3534, 9000, None), ("Kemptville", "ON", 45.0166, -75.6448, 4000, None),
    ("Gananoque", "ON", 44.3300, -76.1620, 5200, (300, 450)), ("Napanee", "ON", 44.2490, -76.9500, 16000, None),
    ("Picton", "ON", 44.0080, -77.1400, 4500, None), ("Port Hope", "ON", 43.9510, -78.2920, 17000, (270, 450)),
    ("Haliburton", "ON", 45.0490, -78.5080, 1800, None), ("Parry Sound", "ON", 45.3470, -80.0350, 6400, (0, 180)),
    ("Kapuskasing", "ON", 49.4170, -82.4330, 8300, None), ("Timmins", "ON", 48.4758, -81.3304, 41000, None),
    ("Kenora", "ON", 49.7670, -94.4890, 14000, None), ("Elliot Lake", "ON", 46.3850, -82.6530, 11000, None),
    ("Goderich", "ON", 43.7430, -81.7140, 7700, (0, 180)), ("Stratford", "ON", 43.3700, -80.9820, 33000, None),
    ("Woodstock", "ON", 43.1306, -80.7467, 46000, None), ("Tillsonburg", "ON", 42.8620, -80.7280, 18000, None),
    ("Simcoe", "ON", 42.8370, -80.3040, 15000, None), ("Chatham", "ON", 42.4048, -82.1910, 45000, None),
    ("Leamington", "ON", 42.0530, -82.5990, 29000, (270, 450)), ("Wallaceburg", "ON", 42.5930, -82.3870, 10000, None),
    ("Listowel", "ON", 43.7350, -80.9530, 7500, None), ("Hanover", "ON", 44.1530, -81.0270, 7700, None),
    ("Wasaga Beach", "ON", 44.5210, -80.0160, 24000, (90, 270)), ("Innisfil", "ON", 44.3000, -79.6170, 43000, (180, 330)),
    ("Bradford", "ON", 44.1140, -79.5650, 42000, None), ("Georgetown", "ON", 43.6490, -79.9300, 45000, None),
    ("Orangeville", "ON", 43.9200, -80.0940, 30000, None), ("Fergus", "ON", 43.7050, -80.3770, 21000, None),
    ("Grimsby", "ON", 43.2000, -79.5600, 28000, (90, 270)), ("Welland", "ON", 42.9920, -79.2480, 56000, None),
    ("Fort Erie", "ON", 42.9050, -78.9330, 33000, (180, 330)), ("Dryden", "ON", 49.7830, -92.8370, 7400, None),
    # Manitoba
    ("Winnipeg", "MB", 49.8951, -97.1384, 750000, None), ("Brandon", "MB", 49.8485, -99.9501, 52000, None),
    ("Steinbach", "MB", 49.5258, -96.6839, 18000, None), ("Portage la Prairie", "MB", 49.9728, -98.2925, 13000, None),
    ("Selkirk", "MB", 50.1436, -96.8836, 10500, None), ("Thompson", "MB", 55.7435, -97.8558, 13500, None),
    ("Winkler", "MB", 49.1817, -97.9397, 13800, None), ("Dauphin", "MB", 51.1494, -100.0502, 8500, None),
    ("The Pas", "MB", 53.8251, -101.2541, 5500, None), ("Morden", "MB", 49.1919, -98.1014, 9900, None),
    # Saskatchewan
    ("Saskatoon", "SK", 52.1332, -106.6700, 270000, None), ("Regina", "SK", 50.4452, -104.6189, 230000, None),
    ("Prince Albert", "SK", 53.2033, -105.7531, 37000, None), ("Moose Jaw", "SK", 50.3934, -105.5519, 34000, None),
    ("Swift Current", "SK", 50.2851, -107.7972, 17000, None), ("Yorkton", "SK", 51.2139, -102.4628, 16000, None),
    ("North Battleford", "SK", 52.7575, -108.2861, 14000, None), ("Estevan", "SK", 49.1392, -102.9861, 11000, None),
    ("Lloydminster", "SK", 53.2783, -110.0058, 31000, None), ("Weyburn", "SK", 49.6608, -103.8525, 11000, None),
    # Alberta
    ("Calgary", "AB", 51.0447, -114.0719, 1310000, None), ("Edmonton", "AB", 53.5461, -113.4938, 1010000, None),
    ("Red Deer", "AB", 52.2690, -113.8116, 100000, None), ("Lethbridge", "AB", 49.6956, -112.8451, 100000, None),
    ("St. Albert", "AB", 53.6305, -113.6256, 68000, None), ("Medicine Hat", "AB", 50.0405, -110.6766, 63000, None),
    ("Grande Prairie", "AB", 55.1707, -118.7947, 64000, None), ("Airdrie", "AB", 51.2917, -114.0144, 75000, None),
    ("Spruce Grove", "AB", 53.5450, -113.9008, 38000, None), ("Okotoks", "AB", 50.7267, -113.9750, 31000, None),
    ("Fort McMurray", "AB", 56.7264, -111.3803, 68000, None), ("Leduc", "AB", 53.2594, -113.5492, 35000, None),
    ("Sherwood Park", "AB", 53.5413, -113.2958, 72000, None), ("Cochrane", "AB", 51.1890, -114.4670, 33000, None),
    ("Camrose", "AB", 53.0167, -112.8167, 19000, None), ("Canmore", "AB", 51.0892, -115.3593, 15000, None),
    ("Brooks", "AB", 50.5642, -111.8989, 15000, None), ("Wetaskiwin", "AB", 52.9692, -113.3769, 12600, None),
    ("Lacombe", "AB", 52.4683, -113.7370, 13600, None), ("Olds", "AB", 51.7928, -114.1067, 9200, None),
    ("Hinton", "AB", 53.4000, -117.5833, 9800, None), ("Whitecourt", "AB", 54.1430, -115.6830, 10000, None),
    ("Cold Lake", "AB", 54.4642, -110.1825, 15000, None), ("Strathmore", "AB", 51.0378, -113.4003, 14000, None),
    ("High River", "AB", 50.5808, -113.8711, 14000, None), ("Banff", "AB", 51.1784, -115.5708, 8300, None),
    ("Drumheller", "AB", 51.4636, -112.7133, 7900, None), ("Slave Lake", "AB", 55.2833, -114.7667, 6800, None),
    # British Columbia
    ("Vancouver", "BC", 49.2550, -123.1100, 660000, (0, 200)), ("Burnaby", "BC", 49.2488, -122.9805, 250000, None),
    ("Surrey", "BC", 49.1300, -122.8000, 570000, None), ("Richmond", "BC", 49.1666, -123.1336, 210000, (0, 200)),
    ("Coquitlam", "BC", 49.2838, -122.7932, 150000, None), ("Langley", "BC", 49.1044, -122.6600, 135000, None),
    ("Abbotsford", "BC", 49.0504, -122.3045, 155000, None), ("North Vancouver", "BC", 49.3200, -123.0724, 90000, (0, 120)),
    ("Maple Ridge", "BC", 49.2194, -122.6019, 90000, None), ("Chilliwack", "BC", 49.1579, -121.9515, 95000, None),
    ("Victoria", "BC", 48.4400, -123.3656, 370000, (300, 450)), ("Nanaimo", "BC", 49.1659, -123.9401, 100000, (180, 330)),
    ("Kelowna", "BC", 49.8880, -119.4960, 145000, (0, 180)), ("Kamloops", "BC", 50.6745, -120.3273, 98000, None),
    ("Prince George", "BC", 53.9171, -122.7497, 77000, None), ("Vernon", "BC", 50.2671, -119.2720, 44000, None),
    ("Penticton", "BC", 49.4991, -119.5937, 37000, None), ("Courtenay", "BC", 49.6841, -124.9936, 28000, (180, 330)),
    ("Campbell River", "BC", 50.0244, -125.2475, 35000, (180, 330)), ("Duncan", "BC", 48.7787, -123.7079, 5000, None),
    ("Parksville", "BC", 49.3196, -124.3137, 13000, (180, 330)), ("Port Alberni", "BC", 49.2339, -124.8055, 18000, None),
    ("Salmon Arm", "BC", 50.7001, -119.2838, 19000, None), ("Cranbrook", "BC", 49.5097, -115.7688, 21000, None),
    ("Nelson", "BC", 49.4928, -117.2948, 11000, None), ("Fort St. John", "BC", 56.2465, -120.8476, 21000, None),
    ("Terrace", "BC", 54.5182, -128.6032, 12000, None), ("Squamish", "BC", 49.7016, -123.1558, 24000, None),
    ("Mission", "BC", 49.1330, -122.3110, 41000, None), ("Sidney", "BC", 48.6500, -123.3990, 12000, (180, 330)),
    ("Langford", "BC", 48.4500, -123.5050, 46000, None), ("Powell River", "BC", 49.8352, -124.5247, 13000, (0, 180)),
    ("Williams Lake", "BC", 52.1417, -122.1417, 11000, None), ("Quesnel", "BC", 52.9784, -122.4927, 10000, None),
    ("Dawson Creek", "BC", 55.7596, -120.2353, 12000, None), ("Prince Rupert", "BC", 54.3150, -130.3208, 12000, (0, 180)),
    ("Whistler", "BC", 50.1163, -122.9574, 14000, None), ("Comox", "BC", 49.6730, -124.9280, 15000, (180, 330)),
    # Territories
    ("Whitehorse", "YT", 60.7212, -135.0568, 28000, None), ("Yellowknife", "NT", 62.4540, -114.3718, 20000, None),
]

# Store counts per banner and province: a rough match for each banner's real footprint.
COUNTS = {
    "sobeys": {"NS": 42, "NB": 22, "PE": 6, "NL": 16, "ON": 72, "MB": 22, "SK": 13, "AB": 36, "BC": 6},
    "foodland": {"NS": 26, "NB": 20, "PE": 5, "NL": 24, "ON": 110},
    "safeway": {"MB": 17, "SK": 16, "AB": 78, "BC": 86, "YT": 1},
    "iga": {"QC": 280, "NB": 6},
    "freshco": {"ON": 96, "MB": 6, "SK": 7, "AB": 16, "BC": 22},
    "thrifty": {"BC": 26},
    "farmboy": {"ON": 52},
    "longos": {"ON": 40},
    "tradition": {"QC": 58},
    "lawtons": {"NS": 42, "NB": 16, "PE": 5, "NL": 15},
    "needs": {"NS": 48, "NB": 26, "PE": 7, "NL": 30},
}

# How strongly each banner favours big places (1 = in proportion to population, 0 = every town equally).
PULL = {"sobeys": 0.85, "foodland": 0.25, "safeway": 0.85, "iga": 0.8, "freshco": 1.0, "thrifty": 0.9,
        "farmboy": 1.0, "longos": 1.0, "tradition": 0.45, "lawtons": 0.55, "needs": 0.45}

# Banners that only operate in part of a province.
ONLY = {
    "longos": {"Toronto", "Mississauga", "Brampton", "Markham", "Vaughan", "Richmond Hill", "Oakville", "Burlington",
               "Newmarket", "Aurora", "Milton", "Pickering", "Ajax", "Whitby", "Oshawa", "Hamilton", "Georgetown", "Bradford"},
    "farmboy": {"Ottawa", "Kanata", "Orléans", "Kingston", "Toronto", "Mississauga", "Markham", "Vaughan", "Oakville",
                "Burlington", "Whitby", "Oshawa", "London", "Kitchener", "Waterloo", "Guelph", "Cornwall", "Belleville",
                "Brockville", "Carleton Place", "Kemptville", "Peterborough", "Barrie", "Richmond Hill", "Milton", "Cambridge"},
    "thrifty": {"Victoria", "Langford", "Sidney", "Duncan", "Nanaimo", "Parksville", "Courtenay", "Comox", "Campbell River",
                "Port Alberni", "Vancouver", "Burnaby", "Surrey", "Richmond", "Coquitlam", "North Vancouver"},
    "iga": {"Edmundston", "Grand Falls", "Saint-Quentin", "Caraquet", "Shippagan", "Tracadie", "Campbellton", "Dalhousie",
            "Bathurst", "Dieppe", "Moncton", "Shediac", "Richibucto"},
}
NO_BIG_CITY = {"foodland": 120000, "tradition": 300000, "needs": 400000}
MAX_PER_TOWN = {"foodland": 2, "tradition": 3}

AREAS = ["North", "South", "East", "West", "Centre", "Plaza", "Crossing", "Village", "Square", "Commons", "Heights",
         "Park", "Station", "Junction", "Corner", "Market", "Gardens", "Landing", "Ridge", "Mall", "Valley", "Point"]

HOURS = {"grocery": ["7am - 10pm", "8am - 10pm", "7am - 11pm", "8am - 9pm", "7am - 10pm"],
         "pharmacy": ["9am - 9pm", "8am - 10pm", "9am - 6pm"], "convenience": ["7am - 11pm", "6am - 11pm", "24 hours"]}
KIND = {"lawtons": "pharmacy", "needs": "convenience"}
VOILA_PROVINCES = {"ON", "QC", "AB", "BC", "MB", "NS", "NB"}  # approximate pickup/delivery coverage
VOILA_BANNERS = {"sobeys", "safeway", "iga", "thrifty", "freshco"}
FUEL_BANNERS = {"sobeys", "safeway", "iga", "foodland"}


def place(rng, lat, lng, pop, sector):
    """A point near the town centre, inside the town's land sector if it has one."""
    radius = min(14.0, 1.0 + math.sqrt(pop) / 110)
    lo, hi = sector or (0, 360)
    ang = math.radians(rng.uniform(lo, hi))
    d = radius * math.sqrt(rng.uniform(0.04, 1))
    dlat = d * math.cos(ang) / 111.0
    dlng = d * math.sin(ang) / (111.0 * math.cos(math.radians(lat)))
    return round(lat + dlat, 5), round(lng + dlng, 5)


def main():
    rng = random.Random(1907)
    stores = []
    used_names = set()
    for banner, by_prov in COUNTS.items():
        for prov, n in by_prov.items():
            towns = [t for t in TOWNS if t[1] == prov]
            if banner in ONLY and not (banner == "iga" and prov == "QC"):  # IGA covers all of Quebec
                towns = [t for t in towns if t[0] in ONLY[banner]]
            if banner in NO_BIG_CITY:
                towns = [t for t in towns if t[4] < NO_BIG_CITY[banner]] or towns
            weights = [t[4] ** PULL[banner] for t in towns]
            per_town = {}
            for _ in range(n):
                for _try in range(50):
                    town = rng.choices(towns, weights)[0]
                    if per_town.get(town[0], 0) < MAX_PER_TOWN.get(banner, 999):
                        break
                per_town[town[0]] = per_town.get(town[0], 0) + 1
            for (name, p, lat, lng, pop, sector) in towns:
                k = per_town.get(name, 0)
                areas = rng.sample(AREAS, min(k, len(AREAS))) if k > 1 else [""]
                for i in range(k):
                    area = areas[i % len(areas)] if k > 1 else ""
                    label = f"{BANNER_NAMES[banner]} {name}{' ' + area if area else ''}"
                    if label in used_names:
                        label = f"{label} {i + 2}"
                    used_names.add(label)
                    kind = KIND.get(banner, "grocery")
                    flags = ""
                    if kind == "grocery" and rng.random() < (0.55 if banner in ("sobeys", "safeway", "iga") else 0.2):
                        flags += "p"  # in-store pharmacy
                    if banner in FUEL_BANNERS and rng.random() < 0.22:
                        flags += "f"  # fuel bar next door
                    if banner in VOILA_BANNERS and prov in VOILA_PROVINCES and pop >= 40000:
                        flags += "v"  # Voila delivery or pickup
                    if kind == "pharmacy":
                        flags += "p"
                    la, ln = place(rng, lat, lng, pop, sector)
                    stores.append([banner, label, la, ln, name, prov, rng.choice(HOURS[kind]), flags])
    stores.sort(key=lambda s: (s[5], s[4], s[1]))
    out = {
        "generated": date.today().isoformat(),
        "approximate": True,
        "source": "Approximate prototype directory: real towns, rough banner footprints, positions near town centres.",
        "fields": ["banner", "name", "lat", "lng", "city", "province", "hours", "flags"],
        "stores": [[i + 1, *s] for i, s in enumerate(stores)],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    by = {}
    for s in stores:
        by[s[0]] = by.get(s[0], 0) + 1
    print(f"{len(stores)} stores -> {OUT.relative_to(OUT.parents[3])}  {by}")


BANNER_NAMES = {"sobeys": "Sobeys", "foodland": "Foodland", "safeway": "Safeway", "iga": "IGA", "freshco": "FreshCo",
                "thrifty": "Thrifty Foods", "farmboy": "Farm Boy", "longos": "Longo's", "tradition": "Marché Tradition",
                "lawtons": "Lawtons Drugs", "needs": "Needs"}

if __name__ == "__main__":
    main()
