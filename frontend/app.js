/* Hero availability search widget */
$('#hgo').onclick = () => {
  F.fl = $('#hf').value; F.min = Number($('#hs').value); F.av = false; F.q = '';
  $('#q').value = '';
  $$('[data-f]').forEach(x => x.classList.toggle('on', x.dataset.f === F.fl));
  $$('[data-av]').forEach(x => x.classList.toggle('on', x.dataset.av === '0'));
  renderGrid();
  $('#rooms-sec').scrollIntoView({ behavior: 'smooth' });
};

/* Map facility names to the shared SVG icon set (API icon field is not used). */
const facilityIcon = name => {
  const n = name.toLowerCase();
  return n.includes('gym') ? 'dumbbell' : n.includes('cricket') ? 'cricket' : n.includes('mess') ? 'utensils' : n.includes('guard') ? 'shield' : (n.includes('cctv') || n.includes('camera')) ? 'camera' : 'sparkles';
};

/* Load initial data from the API rather than generating demo rooms in the browser. */
(async () => {
  try {
    await restoreSession();
    await loadRooms();
    refresh();
    const [facilities, reviews] = await Promise.all([api('/facilities'), api('/reviews')]);
    if (facilities.length) $('#fac .am').innerHTML = facilities.map(f => {
      const name = f.name.toLowerCase();
      const type = name.includes('gym') ? 'gym' : name.includes('cricket') ? 'cricket' : name.includes('mess') ? 'mess' : name.includes('guard') ? 'guards' : null;
      const body = `<span class="facility-ico">${icon(facilityIcon(f.name))}</span><b>${esc(f.name)}</b><small>${esc(f.description || '')}</small><em>${type ? `View details ${icon('arrowRight')}` : 'Included for residents'}</em>`;
      return type
        ? `<a class="facility-card" href="facility-details.html?type=${type}" target="_blank" rel="noopener">${body}</a>`
        : `<div class="facility-card static">${body}</div>`;
    }).join('');

    const reviewWrap = $('#rev .tm');
    if (reviews.length) {
      reviewWrap.innerHTML = reviews.map(r => {
        const rating = Math.max(0, Math.min(5, Number(r.rating) || 0));
        const userName = r.user && r.user.name ? r.user.name : 'Verified resident';
        const stars = Array.from({ length: 5 }, (_, i) => `<span class="${i < rating ? 'on' : ''}">${icon('star')}</span>`).join('');
        return `<blockquote class="review-card">
          <div class="review-stars" aria-label="${rating} out of 5 stars">${stars}</div>
          <p>${esc(r.comment)}</p>
          <footer><span class="review-avatar" aria-hidden="true">${esc(userName.trim().charAt(0).toUpperCase() || 'S')}</span><cite><b>${esc(userName)}</b>${r.user && r.user.university ? `<small>${esc(r.user.university)}</small>` : ''}</cite></footer>
        </blockquote>`;
      }).join('');
      $('#rev .sub').textContent = 'Approved reviews from verified residents.';
    } else {
      $('#rev .sub').textContent = 'We only publish reviews from verified residents. New reviews will appear here after move-in.';
      reviewWrap.innerHTML = `<div class="reviews-empty"><span class="reviews-empty-ico">${icon('star')}</span><div><b>No approved reviews yet</b><p>Reviews open once residents move in and verify their stay. Until then, feel free to ask our team anything about rooms, mess or facilities on WhatsApp.</p></div></div>`;
    }
  } catch (error) { toast(`API unavailable: ${error.message}`); }
})();

/* Footer "My bookings & invoices" shortcut */
const footerBookings = $('#footerBookings');
if (footerBookings) footerBookings.addEventListener('click', e => {
  e.preventDefault();
  if (!ME) return;
  if (ME.role === 'admin') { showAdminPanel(); return; }
  show('#portal'); renderMyAccount();
});

/* Scroll-reveal animation */
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
  }), { threshold: 0.06 });
  $$('section,.ft').forEach(section => { section.classList.add('rv'); io.observe(section); });
}
