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
(recipeWrangler.detail.adaptation.<goal>). On 2026-12-15 every Living Lab
recipe answered "not_scored" (no active nutrition profile in the refreshed
RecipeWrangler stores), so the list is a guess at good mains until that is
fixed: re-check with an adaptation request before recording.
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
                {'rid': '6b3cee7b-7865-4fef-b91c-9fd8673e25b4'},   # Welsh rarebit (D)
                {'rid': '7d02ef4e-a681-4faf-b7e7-887bd0c2fcf8'},   # Honey roast ham (D)
                {'rid': '2cb6f893-2ca4-4765-a888-38e7f91f0e9f'},   # Grilled pork chops, student style (C)
                {'rid': '8b59f32e-5e71-4c3f-a5ef-2cff078af06d'},   # Sausage and sage stuffing (D)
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
                {'rid': '18125beb-abd6-4ac9-b1ab-a45984499f2c'},   # túrós csusza (C)
                {'rid': '922aaacb-e020-4325-b8bb-aa5e606a2641'},   # Grilled pork sausage, white bread (D)
                {'rid': 'dfe4ef25-340f-4bed-83ef-40a06a9f3e04'},   # rakott krumpli (C)
                {'rid': '9c882e34-4ab5-4049-9e2f-8fafebf582b2'},   # Deep-fried cheese with rice (D)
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
                {'rid': 'e5666db5-dd8a-4777-a35c-4f267d17c774'},   # Flat meatballs (D)
                {'rid': 'b3136fa7-e2fd-445f-b090-e62c44ae4194'},   # Beef in horseradish sauce (D)
                {'rid': 'a66a1291-9f15-4d97-8a7c-15fc471a55de'},   # Ćevapčići (D)
                {'rid': 'c1c5eec6-e946-4bba-adda-f9bedf8710ae'},   # Lasagna (C)
            ],
        },
    },
}
