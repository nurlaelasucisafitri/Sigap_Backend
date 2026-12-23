// Uji asap (smoke test) end-to-end terhadap server yang sedang berjalan.
// Pemakaian:  npm run start  (terminal lain)  ->  node test/smoke.e2e.mjs
// Syarat: database sudah dimigrasi dan di-seed (npm run migration:run && npm run seed), OTP_DEV_MODE=true.
const BASE = process.env.API_URL || 'http://localhost:3000';
let pass = 0, bad = 0;
const t = (name, cond, extra = '') => { cond ? pass++ : bad++; console.log(cond ? 'OK   ' : 'GAGAL', name, cond ? '' : extra); };
const call = async (method, path, body, token, form) => {
  const headers = { ...(token && { Authorization: 'Bearer ' + token }), ...(body && !form && { 'Content-Type': 'application/json' }) };
  const res = await fetch(BASE + '/' + path.replace(/^\//, ''), { method, headers, body: form || (body && JSON.stringify(body)) });
  let data = null; try { data = await res.json(); } catch {}
  return { s: res.status, d: data };
};
const jpg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
const form = (fields, content = jpg, type = 'application/octet-stream', name = 'laporan.jpg') => {
  const f = new FormData(); for (const k in fields) f.append(k, fields[k]);
  if (content) f.append('photo', new Blob([content], { type }), name); return f;
};
const uniq = String(Date.now()).slice(-8);
const phone = (n) => '+62812' + uniq.slice(0, 6) + n; // nomor unik tiap eksekusi

(async () => {
  let r = await call('GET', '/'); t('health publik', r.s === 200 && r.d.success === true && r.d.data.status === 'ok');
  r = await call('GET', '/emergency-services/nearby'); t('tanpa token 401 (format error standar)', r.s === 401 && r.d.success === false);

  // alur Flutter: daftar tanpa kontak darurat -> OTP -> kontak darurat -> login
  const p1 = phone('11');
  r = await call('POST', '/auth/register', { full_name: 'Uji Satu', phone_number: p1, email: `u1-${uniq}@example.com`, password: 'Rahasia123' });
  t('daftar 201 + format standar', r.s === 201 && r.d.success && r.d.statusCode === 201 && r.d.data.otp_expires_in_seconds === 60, JSON.stringify(r.d));
  const otp = r.d.data.dev_otp;
  r = await call('POST', '/auth/login', { identifier: p1, password: 'Rahasia123' }); t('login sebelum verifikasi 403', r.s === 403);
  r = await call('POST', '/auth/verify-otp', { phone_number: p1, otp_code: '000000' }); t('OTP salah 400', r.s === 400);
  r = await call('POST', '/auth/verify-otp', { phone_number: p1, otp_code: otp });
  t('OTP benar: token di level atas (untuk Flutter) dan di data', r.s === 200 && r.d.token && r.d.user.full_name === 'Uji Satu' && r.d.data.access_token === r.d.token && r.d.data.refresh_token, JSON.stringify(r.d).slice(0, 200));
  const T1 = r.d.token, refresh = r.d.data.refresh_token;
  r = await call('POST', '/me/emergency-contacts', { name: 'Ibu', phone_number: '081200000009', relation: 'Ibu' }, T1); t('tambah kontak darurat', r.s === 201 && r.d.data.phone_number === '+6281200000009');
  r = await call('GET', '/me', null, T1); t('profil + kontak + role user', r.s === 200 && r.d.data.emergency_contacts.length === 1 && r.d.data.roles.includes('user'));
  r = await call('POST', '/auth/refresh', { refresh_token: refresh }); t('refresh token berputar (rotasi)', r.s === 200 && r.d.data.refresh_token !== refresh);
  r = await call('POST', '/auth/refresh', { refresh_token: refresh }); t('refresh token lama ditolak', r.s === 401);

  const p2 = phone('22'), p3 = phone('33');
  const mk = async (name, ph) => { const a = await call('POST', '/auth/register', { full_name: name, phone_number: ph, password: 'Rahasia123' }); const b = await call('POST', '/auth/verify-otp', { phone_number: ph, otp_code: a.d.data.dev_otp }); return b.d.token; };
  const T2 = await mk('Uji Dua', p2), T3 = await mk('Uji Tiga', p3);

  // layanan terdekat (data seed asli)
  r = await call('GET', '/emergency-services/nearby?lat=-6.8694&lng=109.1402&radius_km=10', null, T1);
  t('nearby: layanan Tegal urut jarak', r.s === 200 && r.d.data.length >= 10 && r.d.data.every((x, i, a) => i === 0 || a[i - 1].distance_km <= x.distance_km), 'n=' + r.d.data?.length);
  const mitra = r.d.data.find((x) => x.name === 'RS Mitra Keluarga Tegal');
  t('nomor belum terverifikasi disembunyikan', mitra && mitra.phone_number === '' && mitra.fallback_number === '118');
  const kard = r.d.data.find((x) => x.name === 'RSUD Kardinah'); t('nomor terverifikasi tampil', kard && kard.phone_number === '0283341938');
  r = await call('GET', '/emergency-services/nearest?lat=-6.8694&lng=109.1402', null, T1);
  t('nearest per kategori + 6 nomor nasional', ['police', 'fire', 'hospital', 'ambulance'].every((c) => r.d.data[c]) && r.d.national_numbers.length === 6);
  r = await call('GET', '/emergency-services/nearby', null, T1); t('GPS mati -> nomor nasional', r.d.data.length === 0 && r.d.national_numbers.length === 6);

  // laporan + komunitas
  const rep = { category: 'Kecelakaan', description: 'Kecelakaan motor di depan minimarket', latitude: '-6.8697', longitude: '109.1400', address: 'Jl. Pancasila, Tegal', accuracy: '3.2', is_anonymous: 'false' };
  r = await call('POST', '/reports', null, T1, form(rep)); t('laporan 201 (foto octet-stream dari Flutter)', r.s === 201 && r.d.data.status === 'pending_verification', JSON.stringify(r.d));
  const report1 = r.d.data.report_id;
  r = await call('POST', '/reports', null, T1, form({ ...rep, is_anonymous: 'true', category: 'Medis Darurat', description: 'Warga pingsan' })); const report2 = r.d.data?.report_id; t('laporan anonim kategori baru', r.s === 201);
  r = await call('POST', '/reports', null, T1, form(rep, null)); t('tanpa foto 400', r.s === 400);
  r = await call('POST', '/reports', null, T1, form(rep, Buffer.from('bukan gambar'))); t('file palsu .jpg ditolak (magic bytes)', r.s === 400);
  r = await call('POST', '/reports', null, T1, form({ ...rep, category: 'Maling' })); t('kategori salah 400', r.s === 400);
  r = await call('POST', '/reports', null, T1, form({ ...rep, description: 'x'.repeat(301) })); t('deskripsi >300 400', r.s === 400);

  r = await call('GET', '/community/feed?lat=-6.8797&lng=109.1256', null, T2);
  const posts = Object.fromEntries(r.d.data.map((p) => [p.id, p]));
  t('feed: bentuk sesuai Flutter, anonim tersamar', r.s === 200 && r.d.data.length >= 2 && posts[report1].author_name === 'Uji Satu' && posts[report2].author_name === 'Anonim' && /km$/.test(posts[report1].distance) && posts[report1].image_url.includes('/uploads/'), JSON.stringify(r.d).slice(0, 300));
  const vote = (tok, v, id = report1) => call('POST', `/community/posts/${id}/vote`, { value: v }, tok);
  r = await vote(T2, 'up'); t('upvote', r.d.data.upvotes === 1 && r.d.data.my_vote === 'up');
  r = await vote(T2, 'down'); t('ganti ke downvote menimpa (satu orang satu suara)', r.d.data.upvotes === 0 && r.d.data.downvotes === 1);
  r = await vote(T2, 'none'); t('batal suara', r.d.data.downvotes === 0 && r.d.data.my_vote === null);
  await vote(T2, 'down'); r = await vote(T3, 'down'); t('downvote 2 -> Diduga hoax (HOAX_THRESHOLD=2)', r.d.data.downvotes === 2 && r.d.data.is_suspected_hoax === true);
  r = await vote(T3, 'x'); t('nilai vote salah 400', r.s === 400);
  r = await call('POST', `/community/posts/${report2}/report`, { reason: 'Lokasi Tidak Sesuai' }, T2); t('laporkan postingan', r.s === 201 || r.s === 200);
  r = await call('POST', `/community/posts/${report1}/comments`, { text: 'Sudah ada polisi?' }, T2); t('komentar', r.s === 201 && r.d.data.author_name === 'Uji Dua'); const commentId = r.d.data?.id;
  r = await call('GET', `/community/posts/${report1}/comments`, null, T3); t('daftar komentar', r.d.data.length === 1);

  // RBAC dan ABAC
  r = await call('GET', '/admin/services', null, T1); t('RBAC: warga ke /admin/services 403', r.s === 403);
  r = await call('GET', '/users', null, T1); t('RBAC: warga ke /users 403', r.s === 403);
  r = await call('PATCH', `/reports/${report1}`, { description: 'Diubah pemilik' }, T1); t('ABAC: pemilik boleh ubah laporannya', r.s === 200 && r.d.data.description === 'Diubah pemilik');
  r = await call('PATCH', `/reports/${report1}`, { description: 'Diubah orang lain' }, T2); t('ABAC: warga lain TIDAK boleh ubah (403)', r.s === 403);
  r = await call('DELETE', `/community/comments/${commentId}`, null, T3); t('ABAC: bukan pemilik tidak boleh hapus komentar (403)', r.s === 403);
  r = await call('DELETE', `/community/comments/${commentId}`, null, T2); t('ABAC: pemilik boleh hapus komentar', r.s === 200);

  const adm = await call('POST', '/auth/login', { identifier: 'admin@sigap.id', password: process.env.SEED_ADMIN_PASSWORD || 'admin123456' });
  t('login admin (seed)', adm.s === 200 && adm.d.user.roles.includes('admin'), JSON.stringify(adm.d).slice(0, 200)); const TA = adm.d.token;
  const mod = await call('POST', '/auth/login', { identifier: 'moderator@sigap.id', password: 'moderator123456' }); const TM = mod.d.token;
  r = await call('GET', '/admin/reports?status=pending_verification', null, TM); t('moderator melihat antrean moderasi', r.s === 200 && r.d.data.length >= 2);
  r = await call('PATCH', `/admin/reports/${report2}/status`, { status: 'rejected' }, TM); t('moderator menolak laporan', r.s === 200);
  r = await call('GET', '/community/feed', null, T2); t('laporan ditolak hilang dari feed', !r.d.data.some((p) => p.id === report2));
  r = await call('GET', '/users', null, TM); t('moderator tidak boleh /users (403)', r.s === 403);
  r = await call('GET', '/users', null, TA); t('admin melihat daftar pengguna', r.s === 200 && r.d.data.length >= 3);
  r = await call('GET', '/roles', null, TA); t('admin melihat role + permission', r.s === 200 && r.d.data.find((x) => x.name === 'user').permissions.includes('report.edit.own'));
  r = await call('GET', '/admin/services', null, TA); t('admin melihat 46+ layanan (nomor asli)', r.s === 200 && r.d.data.length >= 46 && r.d.data.find((x) => x.name === 'RS Mitra Keluarga Tegal').phone_number === '0283340999');
  const svcId = r.d.data.find((x) => x.name === 'RS Mitra Keluarga Tegal').id;
  r = await call('PUT', `/admin/services/${svcId}`, { phone_verified: true, status_verifikasi: 'sudah_ditelepon' }, TM); t('moderator menandai nomor terverifikasi', r.s === 200 && r.d.data.phone_verified === true);
  r = await call('DELETE', `/admin/services/${svcId}`, null, TM); t('moderator TIDAK boleh menonaktifkan layanan (403)', r.s === 403);

  // statistik + P3K
  r = await call('GET', '/stats/monthly?year=' + new Date().getFullYear(), null, T1); const act = r.d.data.filter((m) => m.total);
  t('statistik bulanan saya', r.s === 200 && r.d.scope === 'me' && act.length === 1, JSON.stringify(act));
  r = await call('GET', '/stats/monthly?scope=all', null, T1); t('statistik seluruhnya: warga 403', r.s === 403);
  r = await call('GET', '/stats/monthly?scope=all', null, TM); t('statistik seluruhnya: moderator boleh', r.s === 200 && r.d.scope === 'all');
  r = await call('POST', '/first-aid/chat', { message: 'korban berdarah dan tidak sadar' }, T1); t('P3K dari database', r.s === 200 && r.d.guidance.priority === 1 && r.d.guidance.steps.length === 3 && r.d.note);
  r = await call('POST', '/first-aid/chat', { message: 'bingung' }, T1); t('P3K panduan umum', r.d.guidance.priority === 2);
  r = await call('GET', '/me/reports', null, T1); t('riwayat laporan saya', r.s === 200 && r.d.data.length >= 2);

  // pemulihan password
  r = await call('POST', '/auth/forgot-password', { identifier: p1 }); const rec = r.d.data.dev_otp;
  r = await call('PATCH', '/auth/password-recovery', { identifier: p1, otp_code: rec, new_password: 'PasswordBaru123' }); t('pemulihan password via OTP', r.s === 200);
  r = await call('POST', '/auth/login', { identifier: p1, password: 'PasswordBaru123' }); t('login dengan password baru', r.s === 200);
  r = await call('POST', '/auth/google', {}); t('Google tanpa token 400', r.s === 400);

  console.log(`\nHasil: ${pass} lulus, ${bad} gagal`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('ERROR', e); process.exit(2); });
