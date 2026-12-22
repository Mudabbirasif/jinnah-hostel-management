const hostelLocation = 'Jinnah Hostel, Sahiwal, Punjab, Pakistan';
const mapQuery = encodeURIComponent(hostelLocation);

$('#hostelMap').src = `https://maps.google.com/maps?q=${mapQuery}&output=embed`;
$('#dir').href = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;
