/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : โหลดสินค้า + ปุ่มกรอง mood
   - order.html   : เติมฟอร์มอัตโนมัติ + ส่งออเดอร์ไป Apps Script
   - admin.html   : อ่านออเดอร์จาก Google Sheet (CSV) มาแสดงเป็นตาราง
   แต่ละส่วนทำงานเฉพาะเมื่อพบ element ของหน้านั้นๆ
   ========================================================== */

(function () {
  "use strict";

  /* ---------- ค่าคงที่ ---------- */
  var PRODUCTS_URL = "products.json";

  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbwsHxQbxS8aGkNSxx9zLLNJvzxDKkzerblCPQJcFj_2GHDSuevXMhOpe8u59-7EjCxlsA/exec";

  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDu_2JiF0GyN9XsSvjbYbZTLvnLDmYdluSPgOOlDQLyAVMPLmycfjKaHQs6GygWCI4cO760JtaJjV9/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var TYPE_LABELS = { spray: "น้ำหอมฉีดตัว", rollon: "โรลออน" };

  /* ---------- ตัวช่วยทั่วไป ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  function formatPrice(price) {
    var n = Number(price);
    if (isNaN(n)) return String(price);
    return n.toLocaleString("th-TH") + " บาท";
  }

  /* ==========================================================
     1) product.html
     ========================================================== */
  var allProducts = [];

  function initProductPage() {
    var filterBar = document.getElementById("filter-bar");
    var list = document.getElementById("product-list");
    if (!filterBar || !list) return;

    var params = new URLSearchParams(window.location.search);
    var initialMood = (params.get("mood") || "all").toLowerCase();
    var valid = MOODS.some(function (m) { return m.key === initialMood; });
    if (!valid) initialMood = "all";

    buildFilterBar(filterBar, list, initialMood);

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        allProducts = Array.isArray(data) ? data : [];
        renderProducts(list, initialMood);
      })
      .catch(function (error) {
        console.error(error);
        list.textContent = "ไม่สามารถโหลดรายการสินค้าได้ กรุณาลองใหม่อีกครั้ง";
      });
  }

  function buildFilterBar(filterBar, list, activeMood) {
    filterBar.textContent = "";
    MOODS.forEach(function (m) {
      var btn = el("button", "filter-btn", m.label);
      btn.type = "button";
      btn.setAttribute("data-mood", m.key);
      setActive(btn, m.key === activeMood);

      btn.addEventListener("click", function () {
        var buttons = filterBar.querySelectorAll(".filter-btn");
        for (var i = 0; i < buttons.length; i++) {
          setActive(buttons[i], buttons[i] === btn);
        }
        renderProducts(list, m.key);
        syncMoodToUrl(m.key);
      });

      filterBar.appendChild(btn);
    });
  }

  function setActive(btn, isActive) {
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
  }

  function syncMoodToUrl(mood) {
    if (!window.history || !window.history.replaceState) return;
    var url = new URL(window.location.href);
    if (mood === "all") url.searchParams.delete("mood");
    else url.searchParams.set("mood", mood);
    window.history.replaceState(null, "", url.toString());
  }

  function renderProducts(list, mood) {
    list.textContent = "";

    var items = allProducts.filter(function (p) {
      return mood === "all" || p.mood === mood;
    });

    if (items.length === 0) {
      list.appendChild(el("p", "muted", "ยังไม่มีสินค้าในหมวดนี้"));
      return;
    }

    items.forEach(function (p) {
      list.appendChild(createProductCard(p));
    });
  }

  function productFullName(p) {
    return p.size ? p.name + " " + p.size : p.name;
  }

  function createProductCard(p) {
    var card = el("article", "product-card");
    card.setAttribute("data-mood", p.mood);

    // รูป
    var imageWrap = el("div", "product-card__image");
    var img = document.createElement("img");
    img.src = p.image;
    img.alt = productFullName(p);
    img.loading = "lazy";
    imageWrap.appendChild(img);

    // เนื้อหา
    var body = el("div", "product-card__body");

    var moodRow = el("div", "product-card__mood");
    moodRow.appendChild(el("span", "card-dot"));
    moodRow.appendChild(el("span", null, moodLabel(p.mood)));

    var name = el("h3", "product-card__name", p.name);
    var meta = el("p", "product-card__meta", p.size || TYPE_LABELS[p.type] || "");

    // ราคา + ปุ่มสั่งซื้อ
    var footer = el("div", "product-card__footer");
    footer.appendChild(el("span", "price", formatPrice(p.price)));

    var orderLink = el("a", "btn btn--accent", "สั่งซื้อ");
    orderLink.href =
      "order.html?item=" + encodeURIComponent(productFullName(p)) +
      "&price=" + encodeURIComponent(p.price);
    footer.appendChild(orderLink);

    body.appendChild(moodRow);
    body.appendChild(name);
    body.appendChild(meta);
    body.appendChild(footer);

    card.appendChild(imageWrap);
    card.appendChild(body);
    return card;
  }

  /* ==========================================================
     2) order.html
     ========================================================== */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsInput = document.getElementById("items");
    var totalInput = document.getElementById("total");

    // เติมค่าจาก URL ทันทีที่โหลดหน้า (ทั้ง items และ total)
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    if (itemsInput && item !== null) itemsInput.value = item;
    if (totalInput && price !== null) totalInput.value = price;

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var payload = {
        customerName: document.getElementById("customerName").value,
        contact: document.getElementById("contact").value,
        items: document.getElementById("items").value,
        total: document.getElementById("total").value,
        note: document.getElementById("note").value
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(function () {
          window.location.href = "thankyou.html";
        })
        .catch(function (error) {
          console.error(error);
          if (submitBtn) submitBtn.disabled = false;
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        });
    });
  }

  /* ==========================================================
     3) admin.html
     ========================================================== */

  // Parser CSV เขียนเอง: รองรับ "..." , "" (เครื่องหมายคำพูดซ้อน),
  // ขึ้นบรรทัดใหม่ภายในช่อง, และทั้ง \n / \r\n
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }

    // แถวสุดท้ายที่ไม่มีขึ้นบรรทัดใหม่ปิดท้าย
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่างทิ้ง
    return rows.filter(function (r) {
      return r.some(function (cell) { return cell.trim() !== ""; });
    });
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    setMessageRow(tbody, "กำลังโหลดรายการสั่งซื้อ...");

    // เติม timestamp กันเบราว์เซอร์/ชีตส่งข้อมูลเก่าจากแคช
    var url = SHEET_CSV_URL + "&t=" + Date.now();

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        // ถ้าแถวแรกเป็นหัวตาราง (ช่องแรกไม่มีตัวเลขเลย) ให้ข้ามไป
        if (rows.length > 0 && !/\d/.test(rows[0][0] || "")) rows.shift();

        // ชีตต่อรายการใหม่ไว้ท้ายสุด จึงกลับลำดับให้ล่าสุดขึ้นก่อน
        rows.reverse();

        renderOrders(tbody, rows);
      })
      .catch(function (error) {
        console.error(error);
        setMessageRow(tbody, "ไม่สามารถโหลดรายการสั่งซื้อได้ กรุณาลองใหม่อีกครั้ง");
      });
  }

  function setMessageRow(tbody, message) {
    tbody.textContent = "";
    var tr = document.createElement("tr");
    var td = el("td", "muted", message);
    td.colSpan = 6;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function renderOrders(tbody, rows) {
    if (rows.length === 0) {
      setMessageRow(tbody, "ยังไม่มีรายการสั่งซื้อ");
      return;
    }

    tbody.textContent = "";
    rows.forEach(function (r) {
      var tr = document.createElement("tr");
      // คอลัมน์: วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
      for (var i = 0; i < 6; i++) {
        tr.appendChild(el("td", null, r[i] !== undefined ? r[i] : ""));
      }
      tbody.appendChild(tr);
    });
  }

  /* ---------- เริ่มทำงาน ---------- */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
