/* Dokumen Saya — daftar SK, surat tugas, izin penelitian & pengabmas milik dosen/staf yang masuk lewat Gizi-Link */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const API = (window.APP_CONFIG || {}).API_URL || '';
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const WARNA = { 'SK': 'k-sk', 'Surat Tugas': 'k-st', 'Izin Penelitian & Pengabmas': 'k-ip' };

  let dok = [], kategori = 'Semua', urlPratinjau = '';

  function sesi() { return window.GiziSSO && GiziSSO.getStaf ? GiziSSO.getStaf() : null; }

  async function api(body) {
    if (!/^https:\/\/script\.google\.com\//.test(API)) throw new Error('Alamat server belum diisi di config.js.');
    const s = sesi();
    if (!s) { tampilMasuk(); throw new Error('Belum masuk.'); }
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token: s.token }, body)) });
    const j = await res.json();
    if (!j.ok) {
      if (j.kode === 'AUTH') { if (window.GiziSSO) GiziSSO.keluar(false); tampilMasuk(); }
      throw new Error(j.pesan || 'Permintaan gagal.');
    }
    return j;
  }

  function tampilMasuk() { $('layar-masuk').hidden = false; $('layar-daftar').hidden = true; }

  function tgl(s) {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? Number(m[3]) + ' ' + BLN[Number(m[2]) - 1] + ' ' + m[1] : (s || '');
  }

  async function muat() {
    $('status').textContent = 'Memuat dokumen…';
    $('daftar').innerHTML = '';
    try {
      const j = await api({ aksi: 'daftar', semua: $('semua').checked });
      $('nama').textContent = j.semua ? 'Semua dosen & staf' : (j.nama || sesi().nama || '');
      $('wadah-semua').hidden = !j.admin;
      dok = j.dokumen || [];
      gambarChip();
      gambar();
    } catch (e) {
      $('status').textContent = e.message;
    }
  }

  function gambarChip() {
    const jumlah = { Semua: dok.length };
    dok.forEach((d) => { jumlah[d.kategori] = (jumlah[d.kategori] || 0) + 1; });
    const urut = ['Semua', 'SK', 'Surat Tugas', 'Izin Penelitian & Pengabmas'];
    Object.keys(jumlah).forEach((k) => { if (urut.indexOf(k) < 0) urut.push(k); });
    if (!jumlah[kategori]) kategori = 'Semua';
    $('chip').innerHTML = urut.filter((k) => k === 'Semua' || jumlah[k]).map((k) =>
      `<button type="button" role="tab" aria-selected="${k === kategori}" data-k="${esc(k)}">${esc(k)} <small>${jumlah[k] || 0}</small></button>`).join('');
  }

  function gambar() {
    const q = $('cari').value.trim().toLowerCase();
    const list = dok.filter((d) => (kategori === 'Semua' || d.kategori === kategori) &&
      (!q || (d.perihal + ' ' + d.nomor + ' ' + d.tanggal + ' ' + d.kategori).toLowerCase().indexOf(q) >= 0));
    $('status').textContent = !dok.length
      ? 'Belum ada dokumen atas nama Anda. Bila seharusnya ada, pastikan NIP Anda di Gizi-Link sama dengan NIP di dokumen.'
      : list.length ? '' : 'Tidak ada dokumen yang cocok dengan pencarian.';
    $('daftar').innerHTML = list.map((d) => `
      <li class="dok">
        <div class="dok-isi">
          <span class="kat ${WARNA[d.kategori] || ''}">${esc(d.kategori)}</span>${d.baru ? '<span class="baru">Baru</span>' : ''}
          <p class="perihal">${esc(d.perihal)}</p>
          <p class="meta">${esc(tgl(d.tanggal))}${d.nomor ? ' · ' + esc(d.nomor) : ''}${d.orang > 1 ? ' · ' + d.orang + ' orang' : ''}</p>
        </div>
        <button type="button" class="tombol" data-buka="${esc(d.id)}">Buka</button>
      </li>`).join('');
  }

  async function buka(id, tombol) {
    const d = dok.find((x) => x.id === id);
    tombol.disabled = true; const label = tombol.textContent; tombol.textContent = 'Membuka…';
    try {
      const j = await api({ aksi: 'unduh', id });
      const bin = atob(j.data), b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      if (urlPratinjau) URL.revokeObjectURL(urlPratinjau);
      urlPratinjau = URL.createObjectURL(new Blob([b], { type: j.mime || 'application/pdf' }));
      $('pr-unduh').href = urlPratinjau;
      $('pr-unduh').download = j.namaFile || 'dokumen.pdf';
      $('pr-judul').textContent = d ? d.perihal : j.namaFile;
      if (/pdf/i.test(j.mime || '') && !/Android|iPhone|iPad/i.test(navigator.userAgent)) {
        $('pr-bingkai').src = urlPratinjau;
        $('tirai').hidden = false;
      } else {
        $('pr-unduh').click();            // HP / file Word: langsung diunduh
      }
    } catch (e) {
      alert(e.message);
    } finally {
      tombol.disabled = false; tombol.textContent = label;
    }
  }

  function tutup() { $('tirai').hidden = true; $('pr-bingkai').removeAttribute('src'); }

  $('btn-masuk').onclick = () => GiziSSO.masuk(location.href.split('#')[0], 'staf');
  $('cari').addEventListener('input', gambar);
  $('semua').addEventListener('change', muat);
  $('chip').addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) { kategori = b.dataset.k; gambarChip(); gambar(); } });
  $('daftar').addEventListener('click', (e) => { const b = e.target.closest('button[data-buka]'); if (b) buka(b.dataset.buka, b); });
  $('pr-tutup').onclick = tutup;
  $('tirai').addEventListener('click', (e) => { if (e.target.id === 'tirai') tutup(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('tirai').hidden) tutup(); });

  if (sesi()) { $('layar-daftar').hidden = false; muat(); } else tampilMasuk();
})();
