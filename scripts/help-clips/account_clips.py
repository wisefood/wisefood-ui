"""The dashboard and account help clips: dashboard, My Library, My Profile and
profile selection. Registered into clips.CLIPS; texts in texts_account.py.

Profile clips change the profile (a diet, an allergy, a liked food, a second
person), so they run as a guest of their own (`'guest': 'acct'`): the other
clips keep a profile with no diet or allergies. Nothing is sent that would
reach a person: "Keep my account" is shown, not submitted.

Not recorded: the household's first-time setup, which only a new account
(never a guest) is shown.
"""
import json, os, re

from lib import BASE, Director
from clips import CLIPS, LANG_HINT, open_page, scroll_to, qa_input, wait_answer

HERE = os.path.dirname(os.path.abspath(__file__))
LOCALES = os.path.join(HERE, '..', '..', 'app', 'i18n', 'locales')
_LOCALE: dict = {}


def L(lang: str, key: str, **params) -> str:
    if lang not in _LOCALE:
        _LOCALE[lang] = json.load(open(os.path.join(LOCALES, f'{lang}.json'), encoding='utf-8'))
    v = _LOCALE[lang]
    for part in key.split('.'):
        v = v[part]
    for k, x in params.items():
        v = v.replace('{' + k + '}', x)
    return v


def lang_now() -> str:
    return LANG_HINT.get('lang', 'en')


async def visible(locator):
    return locator.locator('visible=true')


# ---------------------------------------------------------------- dashboard

async def clip_open_apps(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    await d.caption(1, t['c1'], hold=300)
    for app in ('foodscholar', 'recipewrangler', 'foodchat'):
        await d.point(page.locator(f'[data-flows="dashboard-app-{app}"]').first, steps=18)
        await d.wait(700)
    await d.caption(2, t['c2'], hold=300)
    about = page.locator('[data-flows="dashboard-app-recipewrangler"] button[aria-label]').first
    await d.click(about)
    await d.wait(2400)
    d.rec.mark('poster')
    await page.keyboard.press('Escape')
    await d.wait(800)
    await d.caption(3, t['c3'], hold=300)
    await d.click(page.locator('[data-flows="dashboard-app-recipewrangler"]').first)
    await page.wait_for_selector('[data-flows="recipes-search-input"]', timeout=60000)
    await d.wait(1600)
    logo = page.locator('header a[href$="/dashboard"], header a[href$="/app/"], header a[href="/app"]').first
    await d.click(logo)
    await page.wait_for_selector('[data-flows="dashboard-app-foodscholar"]', timeout=60000)
    await d.wait(1800)


async def clip_todays_meals(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    sched = page.locator('[data-flows="dashboard-schedule"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, sched, offset=150)
    await d.point(sched, steps=20)
    d.rec.mark('poster')
    await d.wait(2000)
    meal = sched.locator('a[href*="/recipe-wrangler/"]').first
    if await meal.count():
        await d.click(meal)
        await page.wait_for_selector('[data-flows="recipes-detail-nutriscore"]', timeout=60000)
        await d.wait(1800)
        await page.go_back()
        await page.wait_for_selector('[data-flows="dashboard-schedule"]', timeout=60000)
        await d.wait(900)
        await scroll_to(d, sched, offset=150)
    await d.caption(2, t['c2'], hold=300)
    refine = sched.locator('a[href$="/foodchat"]').first
    if await refine.count():
        await d.point(refine)
        await d.wait(1500)
    share = sched.get_by_role('button', name=L(lang, 'share.button')).first
    if await share.count():
        await d.caption(3, t['c3'], hold=300)
        await d.point(share)
        await d.wait(1800)


async def clip_tips(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    spot = page.locator('[data-flows="dashboard-spotlight"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, spot, offset=160)
    await d.point(spot, steps=20)
    d.rec.mark('poster')
    await d.wait(3000)
    link = spot.locator('a[href]').first
    if await link.count():
        await d.caption(2, t['c2'], hold=300)
        await d.click(link)
        await d.wait(3200)


async def clip_recommendations(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    head = page.get_by_text(L(lang, 'dashboard.recipes.recommendedAccent').strip(), exact=False).first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, head, offset=140)
    await d.wait(1200)
    section = head.locator('xpath=ancestor::section[1]')
    if not await section.count():
        section = head.locator('xpath=ancestor::div[2]')
    cards = section.locator('a[href*="/recipe-wrangler/"]').locator('visible=true')
    more = section.locator('a[href$="/recipe-wrangler"]').locator('visible=true')
    if await more.count():
        await d.caption(2, t['c2'], hold=300)
        await scroll_to(d, more.first, offset=420)
        await d.point(more.first)
        await d.wait(1600)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    await scroll_to(d, cards.first, offset=260)
    await d.click(cards.first)
    await page.wait_for_selector('[data-flows="recipes-detail-nutriscore"]', timeout=60000)
    await d.wait(2400)


async def clip_switch_profile(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    await d.caption(1, t['c1'], hold=300)
    await d.click(page.locator('[data-flows="profile-dropdown-trigger"]').first)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    item = page.get_by_role('menuitem', name=L(lang, 'header.menu.switchProfile'))
    if not await item.count():
        item = page.get_by_text(L(lang, 'header.menu.switchProfile'), exact=True)
    await d.click(item.first)
    first = page.locator('[data-flows="profiles-first-member"]').first
    await first.wait_for(timeout=30000)
    await d.wait(1200)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    await d.click(first)
    await page.wait_for_selector('[data-flows="dashboard-app-foodscholar"]', timeout=60000)
    await d.wait(2200)


async def clip_guest(d: Director, t, lang, phone):
    page = d.page
    # The recorder hides the guest banner in every other clip; this one is about it.
    await page.add_style_tag(content='html body .bg-amber-50.border-b.border-amber-200.px-4.py-2 { display: block !important; }')
    await d.wait(400)
    await d.title('WiseFood', t['title'])
    keep = page.locator('[data-flows="guest-keep-account"]').first
    await d.caption(1, t['c1'], hold=300)
    await d.point(keep.locator('xpath=ancestor::div[2]'), steps=20)
    await d.wait(1600)
    await d.click(keep)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await d.wait(1000)
    await d.caption(2, t['c2'], hold=300)
    inputs = dialog.locator('input:visible')
    if await inputs.count():
        await d.type(inputs.first, t['email'], delay=45)
    d.rec.mark('poster')
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=2600)
    # Shown, not submitted: that would turn the recording guest into an account.
    await page.keyboard.press('Escape')
    await d.wait(1000)


# ---------------------------------------------------------------- library

async def clip_library_saved(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    saved = page.locator('[data-flows="library-saved-recipes"]').first
    await d.caption(1, t['c1'], hold=300)
    await d.point(saved, steps=20)
    d.rec.mark('poster')
    await d.wait(2400)
    await d.caption(2, t['c2'], hold=300)
    item = saved.locator('a[href]').locator('visible=true').first
    if await item.count():
        await d.click(item)
        await d.wait(3000)


async def prepare_saved_plan(page, t):
    """Off camera: this guest has a plan (made if needed) and it is saved."""
    import foodchat_clips as fc
    lang = lang_now()
    sid = await fc.ensure_plan_session(page, lang)
    g = await fc.guest(page)
    r = await fc.api(page, 'GET', f"/foodchat/sessions/{sid}/meal-plans/current?member_id={g['memberId']}")
    plan = fc.result(r) or {}
    pid = plan.get('id') or plan.get('plan_id')
    if pid:
        await fc.api(page, 'POST', f'/foodchat/sessions/{sid}/meal-plans/{pid}/save',
                     {'member_id': g['memberId'], 'saved': True})
    await open_page(page, '/library', '[data-flows="library-saved-recipes"]')


async def clip_library_plans(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    plans = page.locator('[data-flows="library-saved-plans"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, plans, offset=180)
    await d.point(plans, steps=20)
    d.rec.mark('poster')
    await d.wait(2200)
    open_btn = plans.get_by_text(L(lang, 'library.planOpen'), exact=False).first
    if await open_btn.count():
        await d.caption(2, t['c2'], hold=300)
        await d.click(open_btn)
        await d.wait(4200)


# ---------------------------------------------------------------- my profile

async def clip_quick_setup(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    await d.caption(1, t['c1'], hold=300)
    await d.click(page.locator('[data-flows="preferences-quick-setup"]').first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await d.wait(1200)
    await d.caption(2, t['c2'], hold=300)
    go = L(lang, 'preferencesWizard.actions.continue')
    save = L(lang, 'preferencesWizard.actions.save')
    for step in range(8):
        if await dialog.get_by_role('button', name=save).count():
            break
        # Tick the first choice of a step that offers some (a diet, an allergy…).
        choice = dialog.locator('[role="checkbox"], [role="radio"], button[aria-pressed]').locator('visible=true')
        if step in (1, 2) and await choice.count():
            await d.click(choice.first, pause=400)
        nxt = dialog.get_by_role('button', name=go)
        if not await nxt.count():
            break
        await d.click(nxt.first, pause=700)
        if step == 1:
            d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    btn = dialog.get_by_role('button', name=save)
    if await btn.count():
        await d.click(btn.first)
    await d.wait(2400)


async def card_add(d: Director, card_flow: str, pick_index: int = 1):
    page = d.page
    lang = lang_now()
    card = page.locator(f'[data-flows="{card_flow}"]').first
    await scroll_to(d, card, offset=160)
    await d.click(card.get_by_role('button', name=L(lang, 'myProfile.actions.add')).first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await d.wait(900)
    options = dialog.locator('button').filter(has_not_text=re.compile(
        '^(%s|%s)$' % (re.escape(L(lang, 'myProfile.actions.cancel')), re.escape(L(lang, 'myProfile.actions.addPreference'))))
    ).locator('visible=true')
    pick = options.nth(pick_index)   # 0 is the dialog's close button
    await d.click(pick)
    await d.wait(600)
    confirm = dialog.locator('button').locator('visible=true').last
    await d.click(confirm)
    await d.wait(1600)
    return card


async def prepare_profile_clean(page, t):
    """Off camera: no diet or allergy left from an earlier take."""
    for flow in ('card-dietary-preferences', 'card-allergies'):
        card = page.locator(f'[data-flows="{flow}"]').first
        for _ in range(6):
            bins = card.locator('button:has([class*="trash"])')
            if not await bins.count():
                break
            await bins.first.click()
            await page.wait_for_timeout(900)
    await page.evaluate('window.scrollTo(0, 0)')


async def clip_diet_allergies(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    await d.caption(1, t['c1'], hold=300)
    await card_add(d, 'card-dietary-preferences', 2)   # vegetarian (1 is omnivore)
    await d.caption(2, t['c2'], hold=300)
    card = await card_add(d, 'card-allergies')
    d.rec.mark('poster')
    await d.wait(1200)
    await d.caption(3, t['c3'], hold=300)
    bin_ = card.locator('button:has([class*="trash"])').first
    if await bin_.count():
        await d.point(bin_)
    await d.wait(3400)   # the spoken line outlasts the caption


async def clip_likes(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    card = page.locator('[data-flows="card-food-likes"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, card, offset=160)
    await d.click(card.get_by_role('button', name=L(lang, 'myProfile.actions.add')).first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    # Food names are the catalogue's (English); browsing works in every language.
    boxes = dialog.locator('.grid > button').locator('visible=true')   # the food tiles
    for i in (3, 4):
        if await boxes.count() > i:
            await d.click(boxes.nth(i))
            await d.wait(600)
    d.rec.mark('poster')
    await d.caption(3, t['c3'], hold=300)
    await d.click(dialog.locator('button').locator('visible=true').last)
    await d.wait(2000)


async def prepare_memory(page, t):
    """Off camera: something remembered (FoodScholar's memory nudge, accepted)."""
    lang = lang_now()
    await open_page(page, '/my-profile', '[data-flows="card-memory"]')
    if await page.locator('[data-flows="memory-why"]').count():
        return
    from texts import T
    q = T['foodscholar-memory'][lang]['q']
    await open_page(page, '/foodscholar', '[data-flows="foodscholar-qa-input"]')
    inp = await qa_input(page)
    await inp.click()
    await page.keyboard.type(q)
    await page.keyboard.press('Enter')

    class _D:
        def __init__(self, p): self.page = p; self.lang = lang
        async def wait(self, ms): await self.page.wait_for_timeout(ms)
        async def click(self, loc): await loc.click()
    await wait_answer(_D(page), need_citation=False, timeout=200)
    keep = page.get_by_role('button', name=L(lang, 'foodChatHome.chat.memory.remember'), exact=True)
    for _ in range(20):
        if await keep.count():
            break
        await page.wait_for_timeout(500)
    if await keep.count():
        await keep.first.click()
        await page.wait_for_timeout(2500)
    await open_page(page, '/my-profile', '[data-flows="card-memory"]')


async def clip_memory(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    card = page.locator('[data-flows="card-memory"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, card, offset=140)
    await d.point(card, steps=20)
    await d.wait(1600)
    why = card.locator('[data-flows="memory-why"]').first
    if await why.count():
        await d.caption(2, t['c2'], hold=300)
        await d.click(why)
        await d.wait(2600)
        d.rec.mark('poster')
        await page.keyboard.press('Escape')
        await d.wait(600)
    await d.caption(3, t['c3'], hold=300)
    edit = card.locator('[data-flows="memory-edit"]').first
    if await edit.count():
        await d.point(edit)
        await d.wait(1200)
    forget = card.get_by_role('button', name=L(lang, 'myProfile.memory.forget')).first
    if await forget.count():
        await d.point(forget)
    await d.wait(1800)


async def clip_details(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    card = page.locator('[data-flows="card-profile-details"]').first
    await d.caption(1, t['c1'], hold=300)
    await d.click(card.get_by_role('button', name=L(lang, 'myProfile.actions.edit')).first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await d.wait(1600)
    d.rec.mark('poster')
    await page.keyboard.press('Escape')
    await d.wait(800)
    await d.caption(2, t['c2'], hold=300)
    pencil = card.locator('button:has([class*="pencil"]), button:has([class*="camera"])').first
    if await pencil.count():
        await d.click(pencil)
        await d.wait(2200)
        await page.keyboard.press('Escape')
        await d.wait(800)
    await d.caption(3, t['c3'], hold=1800)


async def clip_privacy(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    card = page.locator('[data-flows="card-privacy"]').first
    await d.caption(1, t['c1'], hold=300)
    await scroll_to(d, card, offset=140)
    toggle = card.get_by_role('switch').first
    if await toggle.count():
        await d.point(toggle)
    d.rec.mark('poster')
    await d.wait(2200)
    await d.caption(2, t['c2'], hold=300)
    kept = page.locator('[data-flows="card-data-kept"]').first
    await scroll_to(d, kept, offset=160)
    await d.point(kept, steps=20)
    await d.wait(2200)
    await d.caption(3, t['c3'], hold=300)
    danger = page.locator('[data-flows="card-danger-zone"]').first
    await scroll_to(d, danger, offset=200)
    await d.point(danger, steps=20)
    await d.wait(2400)


# ---------------------------------------------------------------- profiles

async def prepare_profiles(page, t):
    """Off camera: reach the profile choice the way a person does (Switch Profile)."""
    lang = lang_now()
    await page.locator('[data-flows="profile-dropdown-trigger"]').first.click()
    await page.wait_for_timeout(700)
    item = page.get_by_role('menuitem', name=L(lang, 'header.menu.switchProfile'))
    if not await item.count():
        item = page.get_by_text(L(lang, 'header.menu.switchProfile'), exact=True)
    await item.first.click()
    await page.locator('[data-flows="profiles-first-member"]').first.wait_for(timeout=30000)
    await page.wait_for_timeout(1500)


async def clip_profiles_choose(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    first = page.locator('[data-flows="profiles-first-member"]').first
    await d.caption(1, t['c1'], hold=300)
    await d.point(first)
    d.rec.mark('poster')
    await d.wait(1400)
    await d.click(first)
    await page.wait_for_selector('[data-flows="dashboard-app-foodscholar"]', timeout=60000)
    await d.wait(1200)
    await d.caption(2, t['c2'], hold=300)
    await d.point(page.locator('[data-flows="profile-dropdown-trigger"]').first)
    await d.wait(2400)


async def pick_age_group(page, dialog, lang, director=None):
    """Choose Adult in the age-group menu (the API needs one; the live form
    before 2026-12-16 sent none when it was left empty)."""
    menu = dialog.get_by_role('combobox').first
    if not await menu.count():
        menu = dialog.get_by_text(L(lang, 'profileSelection.fields.selectAgeGroup'), exact=True).first
    if not await menu.count():
        return
    current = (await menu.inner_text()).strip()
    if current == L(lang, 'profileSelection.ageGroups.adult'):
        return
    if director:
        await director.click(menu)
    else:
        await menu.click()
    await page.wait_for_timeout(500)
    option = page.get_by_role('option', name=L(lang, 'profileSelection.ageGroups.adult')).first
    if director:
        await director.click(option)
    else:
        await option.click()
    await page.wait_for_timeout(400)


async def clip_profiles_add(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    await d.caption(1, t['c1'], hold=300)
    await d.click(page.locator('[data-flows="profiles-add-member"]').first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await d.wait(900)
    await d.caption(2, t['c2'], hold=300)
    await d.type(dialog.get_by_placeholder(L(lang, 'profileSelection.fields.profileNamePlaceholder')).first, t['name'], delay=70)
    await pick_age_group(page, dialog, lang, d)
    d.rec.mark('poster')
    await d.wait(800)
    await d.caption(3, t['c3'], hold=300)
    await d.click(dialog.get_by_role('button', name=L(lang, 'profileSelection.actions.createProfile')).first)
    await d.wait(2600)


async def prepare_profiles_extra(page, t):
    """Off camera: a second profile to remove (made if missing)."""
    await prepare_profiles(page, t)
    lang = lang_now()
    if await page.locator('[data-flows="profiles-add-member"]').locator('xpath=..').get_by_text(t['name']).count():
        return
    await page.locator('[data-flows="profiles-add-member"]').first.click()
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=20000)
    await dialog.get_by_placeholder(L(lang, 'profileSelection.fields.profileNamePlaceholder')).first.fill(t['name'])
    await pick_age_group(page, dialog, lang)
    await dialog.get_by_role('button', name=L(lang, 'profileSelection.actions.createProfile')).first.click()
    await page.wait_for_timeout(2500)


async def clip_profiles_manage(d: Director, t, lang, phone):
    page = d.page
    await d.title('WiseFood', t['title'])
    await d.caption(1, t['c1'], hold=300)
    await d.click(page.locator('[data-flows="profiles-manage"]').first)
    await d.wait(1000)
    await d.caption(2, t['c2'], hold=300)
    person = page.get_by_text(t['name'], exact=True).first
    tile = person.locator('xpath=ancestor::*[.//button[@aria-label="%s"]][1]' % L(lang, 'profileSelection.actions.delete'))
    await d.click(tile.locator('button[aria-label="%s"]' % L(lang, 'profileSelection.actions.delete')).first)
    dialog = page.get_by_role('dialog').first
    await dialog.wait_for(timeout=15000)
    await d.wait(900)
    d.rec.mark('poster')
    await d.click(dialog.locator('button').locator('visible=true').last)
    await d.wait(1600)
    await d.caption(3, t['c3'], hold=300)
    await d.click(page.locator('[data-flows="profiles-manage"]').first)
    await d.wait(2000)


DASH = {'path': '/dashboard', 'ready': '[data-flows="dashboard-app-foodscholar"]'}
PROFILE = {'path': '/my-profile', 'ready': '[data-flows="card-profile-details"]', 'guest': 'acct'}

CLIPS.update({
    'dashboard-open-apps': dict(DASH, run=clip_open_apps),
    'dashboard-todays-meals': dict(DASH, run=clip_todays_meals),
    'dashboard-tips': dict(DASH, run=clip_tips),
    # The guest with a profile (diet, allergies, likes) gets recommendations.
    'dashboard-recommendations': dict(DASH, guest='acct', run=clip_recommendations),
    'dashboard-switch-profile': dict(DASH, run=clip_switch_profile),
    'dashboard-guest': dict(DASH, run=clip_guest),
    'library-saved': {'path': '/library', 'ready': '[data-flows="library-saved-recipes"]', 'run': clip_library_saved},
    'library-plans': {'path': '/library', 'ready': '[data-flows="library-saved-recipes"]',
                      'prepare': prepare_saved_plan, 'run': clip_library_plans},
    'profile-quick-setup': dict(PROFILE, run=clip_quick_setup),
    'profile-diet-allergies': dict(PROFILE, prepare=prepare_profile_clean, run=clip_diet_allergies),
    'profile-likes': dict(PROFILE, run=clip_likes),
    'profile-memory': dict(PROFILE, prepare=prepare_memory, run=clip_memory),
    'profile-details': dict(PROFILE, run=clip_details),
    'profile-privacy': dict(PROFILE, run=clip_privacy),
    'profiles-choose': dict(DASH, guest='acct', prepare=prepare_profiles, run=clip_profiles_choose),
    'profiles-add': dict(DASH, guest='acct', prepare=prepare_profiles, run=clip_profiles_add),
    'profiles-manage': dict(DASH, guest='acct', prepare=prepare_profiles_extra, run=clip_profiles_manage),
})
