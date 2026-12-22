/* Facility details: sample equipment, mess menu and fictional guard profiles (demo data only). */
const detailsRoot = document.querySelector('#facilityDetails');
const facilities = {
  gym: {
    title: 'Hostel Gym',
    iconKey: 'dumbbell',
    intro: 'A sample overview of the fitness equipment and trainer for the hostel gym.',
    photo: 'images/facility-gym.jpg',
    alt: 'Representative photograph of gym equipment',
    caption: 'Representative gym photograph; it may not show the actual hostel gym.',
    equipment: ['Dumbbells and weight rack', 'Adjustable benches', 'Barbell and weight plates', 'Treadmill', 'Stationary exercise bike', 'Yoga mats and skipping ropes'],
    trainer: 'Abdul Hadi (sample trainer name)'
  },
  cricket: {
    title: 'Indoor Cricket',
    iconKey: 'cricket',
    intro: 'A sample equipment list for a safe indoor cricket practice area.',
    photo: 'images/facility-cricket.jpg',
    alt: 'Representative photograph of a cricket ball',
    caption: 'Representative cricket photograph; it may not show the actual indoor facility.',
    equipment: ['Cricket bats', 'Practice and soft balls', 'Portable stumps and wickets', 'Batting pads and gloves', 'Protective helmets', 'Practice net and first-aid kit']
  },
  mess: {
    title: 'Hostel Mess',
    iconKey: 'utensils',
    intro: 'A sample kitchen photograph and meal plan for residents.',
    photo: 'images/facility-kitchen.jpg',
    alt: 'Representative photograph of a kitchen',
    caption: 'Representative kitchen photograph; it may not show the actual hostel kitchen.',
    meals: [
      ['Breakfast', 'Paratha or toast, egg or chana, seasonal fruit, and tea.'],
      ['Lunch', 'Chicken or daal, rice, roti, and seasonal salad.'],
      ['Dinner', 'Seasonal vegetable or chicken curry, daal, roti, and rice.']
    ]
  },
  guards: {
    title: 'Hostel Security Team',
    iconKey: 'shield',
    intro: 'Illustrative sample profiles for a security-team layout.',
    guards: [
      { name: 'Abdul Rahman', rank: 'Havildar (fictional sample rank)', phone: '000-0000001', photo: 'images/guards/guard-1.svg' },
      { name: 'Muhammad Bilal', rank: 'Naik (fictional sample rank)', phone: '000-0000002', photo: 'images/guards/guard-2.svg' },
      { name: 'Usman Ghani', rank: 'Lance Naik (fictional sample rank)', phone: '000-0000003', photo: 'images/guards/guard-3.svg' }
    ]
  }
};
const type = new URLSearchParams(location.search).get('type');
const item = facilities[type];

function renderList(items) {
  return `<ul class="facility-list">${items.map(entry => `<li><span class="fl-check">${icon('check')}</span><span>${esc(entry)}</span></li>`).join('')}</ul>`;
}

function renderFacility(facility) {
  document.title = `${facility.title} | Jinnah Hostel`;
  const crumbs = `<nav class="fd-crumbs" aria-label="Breadcrumb"><a href="index.html">Hostel</a><span>/</span><a href="index.html#fac">Facilities</a><span>/</span><b>${esc(facility.title)}</b></nav>`;
  const head = `<div class="fd-head"><span class="fd-icon">${icon(facility.iconKey)}</span><div><span class="eyebrow">Facility details</span><h1>${esc(facility.title)}</h1><p class="facility-lead">${esc(facility.intro)}</p></div></div>`;
  const back = `<div class="fd-actions"><a class="btn ghost" href="index.html">${icon('arrowLeft')} Back to hostel</a></div>`;

  if (facility.guards) {
    return `${crumbs}${head}
      <p class="fiction-banner">${icon('info')}<span>Fictional demo content only. These are not real staff, phone numbers, photographs, or verified military-service records.</span></p>
      <div class="guard-grid">${facility.guards.map(guard => `<article class="guard-card">
        <img class="guard-avatar" src="${esc(guard.photo)}" alt="Illustrative fictional avatar for ${esc(guard.name)}">
        <div class="guard-body">
          <h2>${esc(guard.name)}</h2>
          <p class="guard-rank">${esc(guard.rank)}</p>
          <p class="guard-phone">${icon('phone')}<span>Demo phone: <b>${esc(guard.phone)}</b> (invalid placeholder; cannot be called)</span></p>
          <p class="demo-note">${icon('info')}<span>Illustration only; not a photograph of a real person.</span></p>
        </div>
      </article>`).join('')}</div>${back}`;
  }

  const photo = `<figure class="fd-photo"><img class="facility-photo" src="${esc(facility.photo)}" alt="${esc(facility.alt)}"><figcaption class="facility-caption">${icon('image')}<span>${esc(facility.caption)}</span></figcaption></figure>`;

  if (facility.meals) {
    return `${crumbs}${head}
      <div class="fd-grid">${photo}
        <div class="fd-menu-wrap"><h2 class="fd-sub">Sample meal plan</h2>
          <div class="menu-grid">${facility.meals.map(([meal, menu], i) => `<section class="facility-panel meal-panel"><span class="meal-num">0${i + 1}</span><h2>${esc(meal)}</h2><p>${esc(menu)}</p></section>`).join('')}</div>
          <p class="demo-note">${icon('info')}<span>Sample menu only; please confirm the current menu with hostel management.</span></p>
        </div>
      </div>${back}`;
  }

  return `${crumbs}${head}
    <div class="fd-grid">${photo}
      <div class="fd-panel-wrap"><section class="facility-panel">
        <h2>${type === 'gym' ? 'Equipment' : 'Practice equipment'}</h2>
        ${renderList(facility.equipment)}
        ${facility.trainer ? `<p class="demo-note">${icon('user')}<span>Trainer: <b>${esc(facility.trainer)}</b> · sample name, not a confirmed staff listing.</span></p>` : ''}
      </section></div>
    </div>${back}`;
}

if (item) detailsRoot.innerHTML = renderFacility(item);
else {
  document.title = 'Facility not found | Jinnah Hostel';
  detailsRoot.innerHTML = `<nav class="fd-crumbs" aria-label="Breadcrumb"><a href="index.html">Hostel</a><span>/</span><a href="index.html#fac">Facilities</a><span>/</span><b>Not found</b></nav>
    <div class="fd-head"><span class="fd-icon">${icon('alert')}</span><div><span class="eyebrow">Facility details</span><h1>Facility not found</h1><p class="facility-lead">Go back to the hostel page and select one of the facility cards.</p></div></div>
    <div class="fd-actions"><a class="btn ghost" href="index.html">${icon('arrowLeft')} Back to hostel</a></div>`;
}
