/**
 * Not Defteri (Vanilla JS + Tailwind)
 * Öğrenilecekler:
 * 1) State (notes array)
 * 2) localStorage (kalıcılık)
 * 3) Filtre + arama (derived UI)
 * 4) Event Delegation (listeye tek listener)
 * 5) UI render mantığı
 */

// ===== DOM SEÇİMLERİ =====
const noteForm = document.getElementById("noteForm")
const titleInput = document.getElementById("titleInput")
const bodyInput = document.getElementById("bodyInput")
const tagSelect = document.getElementById("tagSelect")
const pinCheck = document.getElementById("pinCheck")
const formInfo = document.getElementById("formInfo")

const searchInput = document.getElementById("searchInput")
const filterSelect = document.getElementById("filterSelect")

const listEl = document.getElementById("list")
const listInfo = document.getElementById("listInfo")
const clearAllBtn = document.getElementById("clearAllBtn")

// ===== STORAGE =====
const STORAGE_KEY = "notes_tailwind_v1"

// ===== STATE =====
// Not yapısı: { id, title, body, tag, pinned, createdAt }
let notes = loadNotes()

// Filtre state'i (UI'den geliyor)
let searchText = ""
let activeTag = "hepsi"

// İlk çizim
render()

// ===== EVENTLER =====

// Form submit: yeni not ekle
noteForm.addEventListener("submit", (e) => {
  e.preventDefault()

  // 1) inputlardan değerleri al
  const title = titleInput.value.trim()
  const body = bodyInput.value.trim()
  const tag = tagSelect.value
  const pinned = pinCheck.checked

  // 2) validasyon: en azından title veya body dolu olsun
  if (!title && !body) {
    formInfo.textContent = "Başlık veya not alanından en az biri dolu olmalı."
    return
  }

  // 3) yeni not oluştur
  const newNote = {
    id: crypto.randomUUID(), // benzersiz id
    title: title || "(Başlıksız)",
    body,
    tag,
    pinned,
    createdAt: Date.now(), // sıralama için
  }

  // 4) state'e ekle (başa ekleyelim)
  notes.unshift(newNote)

  // 5) kaydet + UI güncelle
  saveNotes()
  render()

  // 6) formu temizle
  titleInput.value = ""
  bodyInput.value = ""
  tagSelect.value = "genel"
  pinCheck.checked = false
  formInfo.textContent = "Not eklendi ✅"
})

// Arama: her yazdığında state güncelle + render
searchInput.addEventListener("input", (e) => {
  searchText = e.target.value.toLowerCase()
  render()
})

// Filtre: etikete göre
filterSelect.addEventListener("change", (e) => {
  activeTag = e.target.value
  render()
})

// Hepsini sil
clearAllBtn.addEventListener("click", () => {
  const ok = confirm("Tüm notlar silinsin mi?")
  if (!ok) return
  notes = []
  saveNotes()
  render()
})

// ===== EVENT DELEGATION (tek listener) =====
// Not listesindeki butonlara tek tek listener eklemiyoruz.
// Listeye 1 tane click listener koyup tıklananı data-* ile anlıyoruz.
listEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button")
  if (!btn) return

  const action = btn.dataset.action // "delete" | "pin"
  const id = btn.dataset.id

  // id yoksa çık
  if (!id) return

  if (action === "delete") {
    const ok = confirm("Bu not silinsin mi?")
    if (!ok) return
    notes = notes.filter((n) => n.id !== id)
    saveNotes()
    render()
  }

  if (action === "pin") {
    // ilgili notu bul, pinned tersine çevir
    const note = notes.find((n) => n.id === id)
    if (!note) return
    note.pinned = !note.pinned
    saveNotes()
    render()
  }
})

// ===== RENDER =====
function render() {
  // 1) filtrelenmiş notları üret (state'ten türetilen liste)
  const filtered = getFilteredNotes()

  // 2) listeyi temizle
  listEl.innerHTML = ""

  // 3) boşsa mesaj
  if (filtered.length === 0) {
    listInfo.textContent = "Eşleşen not yok."
    return
  }

  // 4) bilgi yaz
  listInfo.textContent = `Gösterilen: ${filtered.length} / Toplam: ${notes.length}`

  // 5) her not için kart çiz
  filtered.forEach((n) => {
    const li = document.createElement("li")

    // Tailwind class’larıyla kart görünümü
    li.className =
      "note-card rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"

    // Etiket rengi (basit bir mapping)
    const tagBadge = tagBadgeHtml(n.tag)

    // pinned ise küçük rozet
    const pinnedBadge = n.pinned
      ? `<span class="ml-2 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">PIN</span>`
      : ""

    // Not gövdesi (HTML template)
    li.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <h3 class="truncate text-base font-extrabold">${escapeHtml(n.title)}</h3>
            ${pinnedBadge}
          </div>

          <div class="mt-2 flex items-center gap-2">
            ${tagBadge}
            <span class="text-xs text-slate-500">${formatDate(n.createdAt)}</span>
          </div>

          ${
            n.body
              ? `<p class="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">${escapeHtml(n.body)}</p>`
              : `<p class="mt-3 text-sm text-slate-400">(Not içeriği yok)</p>`
          }
        </div>

        <div class="flex shrink-0 flex-col gap-2">
          <button
            class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
            data-action="pin"
            data-id="${n.id}"
            type="button"
          >
            ${n.pinned ? "Unpin" : "Pinle"}
          </button>

          <button
            class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            data-action="delete"
            data-id="${n.id}"
            type="button"
          >
            Sil
          </button>
        </div>
      </div>
    `

    listEl.appendChild(li)
  })
}

// ===== Filtreleme + sıralama mantığı =====
function getFilteredNotes() {
  // 1) önce pinned olanları üste almak için sıralama yapacağız
  // 2) sonra tag + search filtre

  // Kopya liste (mutasyon yapmayalım)
  let arr = [...notes]

  // pinned üstte, sonra createdAt büyükten küçüğe
  arr.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.createdAt - a.createdAt
  })

  // Tag filtresi
  if (activeTag !== "hepsi") {
    arr = arr.filter((n) => n.tag === activeTag)
  }

  // Arama filtresi
  if (searchText) {
    arr = arr.filter((n) => {
      const t = (n.title || "").toLowerCase()
      const b = (n.body || "").toLowerCase()
      return t.includes(searchText) || b.includes(searchText)
    })
  }

  return arr
}

// ===== LocalStorage =====
function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes))
}

function loadNotes() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// ===== Küçük yardımcılar =====
function formatDate(ms) {
  const d = new Date(ms)
  return d.toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })
}

function tagBadgeHtml(tag) {
  // Tag'e göre küçük renkler (Tailwind)
  const map = {
    genel: "bg-slate-100 text-slate-700",
    is: "bg-blue-100 text-blue-800",
    okul: "bg-emerald-100 text-emerald-800",
    fikir: "bg-purple-100 text-purple-800",
    alisveris: "bg-amber-100 text-amber-800",
  }
  const cls = map[tag] || map.genel
  const label = tagLabel(tag)
  return `<span class="rounded-full px-2 py-1 text-xs font-bold ${cls}">${label}</span>`
}

function tagLabel(tag) {
  const labels = {
    genel: "Genel",
    is: "İş",
    okul: "Okul",
    fikir: "Fikir",
    alisveris: "Alışveriş",
  }
  return labels[tag] || tag
}

// XSS koruması: kullanıcı metnini HTML'e basmadan önce kaçırıyoruz
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
}