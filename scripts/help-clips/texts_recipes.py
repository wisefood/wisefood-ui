"""On-screen words for the RecipeWrangler clips, per interface language.

Same conventions as texts.py: titles are the help panel's feature titles, the
Hungarian and Slovenian use the informal address and need a native speaker's
read. The Analyze tab is labelled in English in every language ("Analyze
Recipe" is hard-coded in the page), so the captions name it that way. The
analyser matches ingredients by their English names: a Hungarian or
Slovenian recipe came out at 32 kcal or 0 kcal a serving (2026-12-15), so
those clips paste the local dish in English and say why.

recipe-improve opens a recipe from the Living Lab collection of its language
(en: Irish, RCSI; hu: ESSRG; sl: OPKP). `candidates` are tried in order, one
per take, until one gets an ingredient swap; `goal` names the goal button
(recipeWrangler.detail.adaptation.<goal>). `rid` is the recipe's `recipe_id`,
the id recipe cards link to: Living Lab recipes also carry a catalog `id` that
opens the same page, but adaptations are keyed by `recipe_id`, so with the
catalog id Improve answers "not assessed". The grades are those of 2026-12-15.
"""

T = {
    'recipes-search': {
        'en': {
            'title': 'Search for recipes',
            'q': 'quick vegetarian dinner with lentils',
            'c1': 'Describe what you feel like eating, in your own words',
            'c2': 'Press Enter',
            'fast': 'Sped up',
            'c3': 'Results fit the diet and allergies of your profile',
            'c4': 'Click a recipe to open it',
        },
        'hu': {
            'title': 'Receptek keresése',
            'q': 'gyors vegetáriánus vacsora lencsével',
            'c1': 'Írd le a saját szavaiddal, mit ennél szívesen',
            'c2': 'Nyomd meg az Entert',
            'fast': 'Gyorsítva',
            'c3': 'A találatok illeszkednek a profilod étrendjéhez és allergiáihoz',
            'c4': 'Kattints egy receptre a megnyitáshoz',
        },
        'sl': {
            'title': 'Iskanje receptov',
            # "… z lečo" (lentils) finds nothing in Slovenian (2026-12-15); beans do.
            'q': 'hitra vegetarijanska večerja s fižolom',
            'c1': 'S svojimi besedami opiši, kaj ti paše',
            'c2': 'Pritisni Enter',
            'fast': 'Pospešeno',
            'c3': 'Zadetki upoštevajo prehrano in alergije iz tvojega profila',
            'c4': 'Klikni recept, da ga odpreš',
        },
    },
    'recipes-analyze': {
        'en': {
            'title': 'Analyse your own recipe',
            'c1': 'Open the Analyze Recipe tab',
            'c2': 'Paste your recipe, ingredients with amounts',
            'recipe': ('Irish stew\n'
                       '600 g lamb neck, diced\n4 potatoes, peeled and quartered\n3 carrots, sliced\n'
                       '2 onions, sliced\n1 litre lamb stock\n2 tbsp chopped parsley\nServes 4'),
            'c3': 'Choose the food table of your country',
            'region': 'IE',
            'c4': 'Click Analyze Recipe',
            'fast': 'Sped up',
            'c5': 'Nutrition, Nutri-Score, footprint and cost per serving',
        },
        'hu': {
            'title': 'Saját recept elemzése',
            'c1': 'Nyisd meg az Analyze Recipe fület',
            'c2': 'Másold be a receptet angolul: a hozzávalókat angol nevükön ismeri fel',
            # Lentil stew came out at 1.6 g protein a serving on the HU table (2026-12-15).
            'recipe': ('Chicken paprikash (csirkepaprikás)\n'
                       '800 g chicken thighs\n2 onions, finely chopped\n2 tbsp sunflower oil\n'
                       '2 tbsp sweet paprika\n1 tomato, chopped\n1 green pepper, sliced\n200 ml sour cream\nServes 4'),
            'c3': 'Válaszd ki az országod tápanyagtábláját',
            'region': 'HU',
            'c4': 'Kattints ide: Recept elemzése',
            'fast': 'Gyorsítva',
            'c5': 'Tápérték, Nutri-Score, környezeti hatás és ár adagonként',
        },
        'sl': {
            'title': 'Analiziraj svoj recept',
            'c1': 'Odpri zavihek Analyze Recipe',
            'c2': 'Prilepi recept v angleščini: sestavine prepozna po angleških imenih',
            'recipe': ('Slovenian barley stew (ričet)\n'
                       '200 g pearl barley\n150 g dried borlotti beans\n1 carrot, sliced\n1 onion, chopped\n'
                       '150 g smoked pork\n1.5 litres water\nServes 4'),
            'c3': 'Izberi prehransko tabelo svoje države',
            'region': 'SI',
            'c4': 'Klikni: Analiziraj recept',
            'fast': 'Pospešeno',
            'c5': 'Hranilna vrednost, Nutri-Score, okoljski odtis in cena na porcijo',
        },
    },
    'recipe-improve': {
        'en': {
            'title': 'Make it healthier or greener',
            'c1': 'A recipe from the Irish Living Lab collection',
            'c2': 'Click Improve next to the ingredients',
            'c3': 'Pick a goal: healthier, greener or both',
            'fast': 'Sped up',
            'c4': 'Before and after, per serving',
            'c5': 'One ingredient swap, and what changes in the steps',
            'c6': 'Read the whole adapted recipe',
            'c7': 'Save your version: FoodChat uses it in your plans',
            'goal': 'goalNutrition',
            'candidates': [
                {'rid': '37fcdf86-2308-514d-b515-e5d6586da2f1'},   # Spicy scrambled eggs: lower-salt, C to B
                {'rid': '4c8fb1a5-9f1d-5c35-9ba0-fba19679965d'},   # Banana bread: wholemeal flour, lower salt (C)
                {'rid': 'eee2cf94-9b4a-56bd-adb0-81c38999e90e'},   # Ultimate basic muffins: lower salt (D)
            ],
        },
        'hu': {
            'title': 'Legyen egészségesebb vagy zöldebb',
            'c1': 'Egy recept a magyar Living Lab gyűjteményéből',
            'c2': 'Kattints a hozzávalók mellett: Javítás',
            'c3': 'Válassz célt: egészségesebb, zöldebb vagy mindkettő',
            'fast': 'Gyorsítva',
            'c4': 'Előtte és utána, adagonként',
            'c5': 'Egy hozzávalócsere, és mi változik a lépésekben',
            'c6': 'Olvasd el a teljes átalakított receptet',
            'c7': 'Mentsd el a változatodat: a FoodChat ezt használja a terveidben',
            'goal': 'goalNutrition',
            'candidates': [
                # Vegetarian first: the memory clip saves "I don't eat meat" to this guest's profile.
                {'rid': 'ESSRG_125'},   # Tortilla pizza: wholemeal tortillas, C to A
                {'rid': 'ESSRG_102'},   # túrós csusza: lean pork for streaky bacon, C to A
                {'rid': 'ESSRG_112'},   # Grilled pork sausage: chicken for pork sausage, D to B
            ],
        },
        'sl': {
            'title': 'Naj bo bolj zdravo ali bolj zeleno',
            'c1': 'Recept iz zbirke slovenskega Living Laba',
            'c2': 'Ob sestavinah klikni: Izboljšaj',
            'c3': 'Izberi cilj: bolj zdravo, bolj zeleno ali oboje',
            'fast': 'Pospešeno',
            'c4': 'Pred spremembo in po njej, na porcijo',
            'c5': 'Ena zamenjava sestavine in kaj se spremeni v korakih',
            'c6': 'Preberi celoten prilagojeni recept',
            'c7': 'Shrani svojo različico: FoodChat jo uporabi v tvojih načrtih',
            'goal': 'goalNutrition',
            'candidates': [
                {'rid': '4a22acf8-0821-485f-be9b-a8949cb1bc27'},   # Moussaka: Greek yoghurt for sour cream, C to B
                {'rid': 'd8e2c4ab-656e-47a7-9114-6db4373d3e73'},   # Flat meatballs: beef chuck for veal mince, D to C
                {'rid': '2f076ea7-d0ec-4434-aed2-f5da26458ff2'},   # Crepes with curd cheese: lower-fat, D to C
            ],
        },
    },
}


# ------------------------------------------------- the other recipe features
# Titles are the help panel's feature titles. The recipe-page clips open `rid`,
# the first Improve candidate of the language (a Living Lab recipe).
_RID = {'en': '37fcdf86-2308-514d-b515-e5d6586da2f1',    # RCSI: Spicy scrambled eggs
        'hu': 'ESSRG_125',                                # ESSRG: Tortilla pizza
        'sl': '4a22acf8-0821-485f-be9b-a8949cb1bc27'}     # OPKP: Moussaka
_FAST = {'en': 'Sped up', 'hu': 'Gyorsítva', 'sl': 'Pospešeno'}

T.update({
    'recipes-personalized': {
        'en': {'title': 'Results that fit you',
               'c1': 'Personalized is on: results respect your profile’s diet and allergies',
               'c2': 'Switch it off to see every recipe',
               'c3': 'Switch it back on to fit your profile again'},
        'hu': {'title': 'Hozzád illő találatok',
               'c1': 'Bekapcsolt Személyre szabott: a találatok követik a profilod étrendjét és allergiáit',
               'c2': 'Kapcsold ki, ha minden receptet látni szeretnél',
               'c3': 'Kapcsold vissza, hogy újra a profilodhoz illjenek'},
        'sl': {'title': 'Zadetki, ki ti ustrezajo',
               'c1': 'Prilagojeno je vklopljeno: zadetki upoštevajo prehrano in alergije iz profila',
               'c2': 'Izklopi ga, da vidiš vse recepte',
               'c3': 'Znova ga vklopi, da se zadetki prilagodijo profilu'},
    },
    'recipes-filters': {
        'en': {'title': 'Filter and sort',
               'c1': 'Click Show Filters',
               'c2': 'Exclude an allergen and pick a diet',
               'c3': 'Choose an order under Sort By',
               'c4': 'Your filters show under the search box: Clear all removes them'},
        'hu': {'title': 'Szűrés és rendezés',
               'c1': 'Kattints a Szűrők megjelenítése gombra',
               'c2': 'Zárj ki egy allergént, és válassz étrendet',
               'c3': 'Válassz sorrendet a Rendezés résznél',
               'c4': 'A szűrőid a keresőmező alatt látszanak: az Összes törlése eltávolítja őket'},
        'sl': {'title': 'Filtriranje in razvrščanje',
               'c1': 'Klikni Prikaži filtre',
               'c2': 'Izključi alergen in izberi prehrano',
               'c3': 'Pri Razvrsti po izberi vrstni red',
               'c4': 'Filtri so pod iskalnim poljem: Počisti vse jih odstrani'},
    },
    'recipes-compare': {
        'en': {'title': 'Compare recipes',
               'c1': 'Tick the box at the top left of a recipe',
               'c2': 'Tick one or two more, up to four',
               'c3': 'Click Compare: the recipes side by side'},
        'hu': {'title': 'Receptek összehasonlítása',
               'c1': 'Jelöld be a négyzetet egy recept bal felső sarkában',
               'c2': 'Jelölj be még egyet-kettőt, legfeljebb négyet',
               'c3': 'Kattints az Összehasonlítás gombra: egymás mellett látod őket'},
        'sl': {'title': 'Primerjaj recepte',
               'c1': 'Označi polje zgoraj levo na receptu',
               'c2': 'Označi še enega ali dva, največ štiri',
               'c3': 'Klikni Primerjaj: recepti so drug ob drugem'},
    },
    'recipes-favorites': {
        'en': {'title': 'Keep your favourites',
               'c1': 'Click the heart on the recipes you like',
               'c2': 'The heart above the results shows only your favourites',
               'c3': 'Click it again for all results; they are in My Library too'},
        'hu': {'title': 'A kedvenceid',
               'c1': 'Kattints a szívre a tetsző recepteken',
               'c2': 'A találatok feletti szív csak a kedvenceidet mutatja',
               'c3': 'Újabb kattintással minden találat visszajön; a Könyvtáradban is megvannak'},
        'sl': {'title': 'Tvoji priljubljeni',
               'c1': 'Klikni srce na receptih, ki so ti všeč',
               'c2': 'Srce nad zadetki pokaže samo priljubljene',
               'c3': 'Ponovni klik vrne vse zadetke; najdeš jih tudi v Moji knjižnici'},
    },
    'recipes-sources': {
        'en': {'title': 'Where the recipes and numbers come from',
               'c1': 'Recipes come from published collections',
               'c2': 'Nutrition values come from national food composition tables',
               'c3': 'Open one to see where it comes from and what it holds'},
        'hu': {'title': 'Honnan származnak a receptek és az adatok?',
               'c1': 'A receptek publikált gyűjteményekből származnak',
               'c2': 'A tápértékek nemzeti tápanyagtáblázatokból jönnek',
               'c3': 'Nyiss meg egyet: honnan származik, és mi van benne'},
        'sl': {'title': 'Od kod so recepti in številke',
               'c1': 'Recepti so iz objavljenih zbirk',
               'c2': 'Hranilne vrednosti so iz nacionalnih tabel sestave živil',
               'c3': 'Odpri eno in poglej, od kod je in kaj vsebuje'},
    },
    'recipes-compare-read': {
        'en': {'title': 'Read the comparison',
               'c1': 'Each row compares one thing: Nutri-Score, time, calories…',
               'c2': 'Read across a row to compare the recipes',
               'c3': 'Click a recipe’s name to open it'},
        'hu': {'title': 'Az összehasonlítás olvasása',
               'c1': 'Minden sor egy dolgot hasonlít össze: Nutri-Score, idő, kalória…',
               'c2': 'Olvass végig egy sort a receptek összevetéséhez',
               'c3': 'Kattints egy recept nevére a megnyitásához'},
        'sl': {'title': 'Branje primerjave',
               'c1': 'Vsaka vrstica primerja eno stvar: Nutri-Score, čas, kalorije …',
               'c2': 'Preberi vrstico, da primerjaš recepte',
               'c3': 'Klikni ime recepta, da ga odpreš'},
    },
    'recipes-compare-manage': {
        'en': {'title': 'Change what you compare',
               'c1': 'Go back to the recipes to add another',
               'c2': 'Tick it and click Compare again',
               'c3': 'Clear All empties the comparison'},
        'hu': {'title': 'Mit hasonlítasz össze?',
               'c1': 'Menj vissza a receptekhez, ha újat adnál hozzá',
               'c2': 'Jelöld be, és kattints újra az Összehasonlítás gombra',
               'c3': 'Az Összes törlése kiüríti az összehasonlítást'},
        'sl': {'title': 'Spremeni, kaj primerjaš',
               'c1': 'Vrni se na recepte, da dodaš še enega',
               'c2': 'Označi ga in znova klikni Primerjaj',
               'c3': 'Počisti vse izprazni primerjavo'},
    },
    'recipe-scores': {
        'en': {'title': 'Scores at a glance',
               'c1': 'Nutri-Score: A is the healthiest, E the least',
               'c2': 'The ? shows how the score was worked out',
               'c3': 'Sustainability: CO₂ per serving, and the cost band when known'},
        'hu': {'title': 'Pontszámok egy pillantással',
               'c1': 'Nutri-Score: az A a legegészségesebb, az E a legkevésbé az',
               'c2': 'A ? megmutatja, hogyan jött ki a pontszám',
               'c3': 'Fenntarthatóság: CO₂ adagonként, és az árkategória, ha ismert'},
        'sl': {'title': 'Ocene na prvi pogled',
               'c1': 'Nutri-Score: A je najbolj zdravo, E najmanj',
               'c2': '? pokaže, kako je bila ocena izračunana',
               'c3': 'Trajnost: CO₂ na porcijo in cenovni razred, če je znan'},
    },
    'recipe-nutrition': {
        'en': {'title': 'Nutrition details',
               'c1': 'Calories and nutrients, in Nutritional Information',
               'c2': 'Switch between per serving and per 100 g',
               'c3': 'Switch between the chart and the grid'},
        'hu': {'title': 'Tápérték részletesen',
               'c1': 'Kalória és tápanyagok a Tápérték információ résznél',
               'c2': 'Válts adagonkénti és 100 g-ra vetített értékek között',
               'c3': 'Válts a diagram és a táblázat között'},
        'sl': {'title': 'Podrobnosti o hranilni vrednosti',
               'c1': 'Kalorije in hranila so pri Prehranskih informacijah',
               'c2': 'Preklapljaj med vrednostmi na porcijo in na 100 g',
               'c3': 'Preklapljaj med grafom in mrežo'},
    },
    'recipe-servings': {
        'en': {'title': 'Servings and substitutes',
               'c1': 'Use + and − next to Servings: the amounts update',
               'c2': 'Missing an ingredient? Click the swap icon next to it',
               'c3': 'A substitute, with what it changes'},
        'hu': {'title': 'Adagok és helyettesítők',
               'c1': 'Az Adagok melletti + és − gombbal a mennyiségek is változnak',
               'c2': 'Hiányzik egy hozzávaló? Kattints a mellette lévő csere ikonra',
               'c3': 'Egy helyettesítő, és hogy mit változtat'},
        'sl': {'title': 'Porcije in nadomestki',
               'c1': 'Z + in − ob Porcijah se količine posodobijo',
               'c2': 'Ti manjka sestavina? Klikni ikono za zamenjavo ob njej',
               'c3': 'Nadomestek in kaj spremeni'},
    },
    'recipe-save': {
        'en': {'title': 'Save it',
               'c1': 'Click Save near the top of the recipe',
               'c2': 'Find it again in My Library'},
        'hu': {'title': 'Mentés',
               'c1': 'Kattints a Mentés gombra a recept tetején',
               'c2': 'A Könyvtáradban újra megtalálod'},
        'sl': {'title': 'Shrani ga',
               'c1': 'Klikni Shrani na vrhu recepta',
               'c2': 'Znova ga najdeš v Moji knjižnici'},
    },
    'recipe-report': {
        'en': {'title': 'Report a problem with the recipe',
               'c1': 'Something wrong? Click Report a problem',
               'c2': 'Choose what is wrong',
               'c3': 'Add a few words if you like, then Send report',
               'detail': 'The salt looks high for four servings.'},
        'hu': {'title': 'Hiba a receptben',
               'c1': 'Valami nem stimmel? Kattints a Hiba jelentése gombra',
               'c2': 'Válaszd ki, mi a hiba',
               'c3': 'Ha szeretnéd, írj pár szót, majd: Jelentés küldése',
               'detail': 'Négy adaghoz soknak tűnik a só.'},
        'sl': {'title': 'Prijavi težavo z receptom',
               'c1': 'Je kaj narobe? Klikni Prijavi težavo',
               'c2': 'Izberi, kaj je narobe',
               'c3': 'Po želji dodaj nekaj besed, nato Pošlji prijavo',
               'detail': 'Za štiri porcije se mi zdi preveč soli.'},
    },
})
for _clip in ('recipe-scores', 'recipe-nutrition', 'recipe-servings', 'recipe-save', 'recipe-report'):
    for _lang in ('en', 'hu', 'sl'):
        T[_clip][_lang].setdefault('rid', _RID[_lang])
for _clip in T:
    for _lang in ('en', 'hu', 'sl'):
        T[_clip][_lang].setdefault('fast', _FAST[_lang])
