/* js/whatsapp.js - WhatsApp links (set your number here) */
/* ---------- WhatsApp: change WA to the hostel's number (country code, no + or spaces) ---------- */
const WA='923001234567';
const waLink=t=>`https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
$('#wa').href=waLink('Assalam o Alaikum! I want to know about seats at Jinnah Hostel.');
$('#wa2').href=$('#wa').href;$$('.walink').forEach(a=>a.href=$('#wa').href);
