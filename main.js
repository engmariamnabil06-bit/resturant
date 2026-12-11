/* ===================================================
   LUXRESTO - site behaviour
   Cart, menu filtering, dish page, booking form.
   =================================================== */
(function () {
    'use strict';

    var CART_KEY = 'luxresto_cart';
    var CURRENCY = (typeof restaurant !== 'undefined' && restaurant.currency) || '$';

    /* ---------- helpers ---------- */
    function money(value) {
        return CURRENCY + Number(value).toFixed(2);
    }

    function dishById(id) {
        return dishes.find(function (d) { return String(d.id) === String(id); });
    }

    function readCart() {
        try {
            var raw = JSON.parse(localStorage.getItem(CART_KEY));
            if (!Array.isArray(raw)) return [];
            return raw
                .map(function (line) {
                    var dish = dishById(line.id);
                    if (!dish) return null;
                    var qty = Math.max(1, Math.min(20, parseInt(line.qty, 10) || 1));
                    return { id: dish.id, qty: qty };
                })
                .filter(Boolean);
        } catch (err) {
            return [];
        }
    }

    function writeCart(lines) {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify(lines));
        } catch (err) {
            /* storage unavailable: cart simply does not persist */
        }
    }

    function cartCount(lines) {
        return lines.reduce(function (sum, line) { return sum + line.qty; }, 0);
    }

    function cartTotal(lines) {
        return lines.reduce(function (sum, line) {
            var dish = dishById(line.id);
            return sum + (dish ? dish.price * line.qty : 0);
        }, 0);
    }

    /* ---------- toast ---------- */
    var toastEl = null;
    var toastTimer = null;

    function toast(message, icon) {
        if (!toastEl) {
            toastEl = document.createElement('div');
            toastEl.className = 'toast';
            toastEl.setAttribute('role', 'status');
            toastEl.setAttribute('aria-live', 'polite');
            document.body.appendChild(toastEl);
        }
        toastEl.innerHTML = '<i class="fa-solid ' + (icon || 'fa-circle-check') + '"></i><span></span>';
        toastEl.querySelector('span').textContent = message;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toastEl.classList.remove('show');
        }, 2600);
    }

    /* ---------- cart drawer ---------- */
    var drawer = null;
    var backdrop = null;
    var lastFocused = null;

    function buildDrawer() {
        if (drawer) return;

        backdrop = document.createElement('div');
        backdrop.className = 'cart-backdrop';
        backdrop.addEventListener('click', closeCart);

        drawer = document.createElement('aside');
        drawer.className = 'cart-drawer';
        drawer.setAttribute('aria-hidden', 'true');
        drawer.setAttribute('aria-label', 'Your cart');
        drawer.innerHTML =
            '<div class="cart-drawer-head">' +
            '  <h2>Your Cart</h2>' +
            '  <button type="button" class="cart-close" aria-label="Close cart"><i class="fa-solid fa-xmark"></i></button>' +
            '</div>' +
            '<ul class="cart-items"></ul>' +
            '<div class="cart-foot">' +
            '  <div class="cart-total"><span>Total</span><span class="cart-total-value">$0.00</span></div>' +
            '  <a class="btn-primary btn-block cart-order" href="#" target="_blank" rel="noopener">' +
            '    <i class="fa-brands fa-whatsapp"></i> Send order on WhatsApp' +
            '  </a>' +
            '  <a class="btn-secondary btn-block cart-call" href="#">' +
            '    <i class="fa-solid fa-phone"></i> Call to order' +
            '  </a>' +
            '  <p class="cart-note">Orders are confirmed by the restaurant by phone or WhatsApp.</p>' +
            '</div>';

        document.body.appendChild(backdrop);
        document.body.appendChild(drawer);

        drawer.querySelector('.cart-close').addEventListener('click', closeCart);

        drawer.querySelector('.cart-items').addEventListener('click', function (event) {
            var btn = event.target.closest('button[data-action]');
            if (!btn) return;
            var id = btn.getAttribute('data-id');
            var action = btn.getAttribute('data-action');
            var lines = readCart();
            var line = lines.find(function (l) { return String(l.id) === String(id); });
            if (!line) return;

            if (action === 'inc') line.qty = Math.min(20, line.qty + 1);
            if (action === 'dec') line.qty = Math.max(1, line.qty - 1);
            if (action === 'remove') lines = lines.filter(function (l) { return String(l.id) !== String(id); });

            writeCart(lines);
            renderCart();
            syncBadges();
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && drawer.classList.contains('open')) closeCart();
        });
    }

    function renderCart() {
        buildDrawer();
        var lines = readCart();
        var list = drawer.querySelector('.cart-items');
        var orderLink = drawer.querySelector('.cart-order');
        var callLink = drawer.querySelector('.cart-call');

        if (!lines.length) {
            list.innerHTML =
                '<li class="cart-empty">' +
                '  <i class="fa-solid fa-basket-shopping"></i>' +
                '  <p>Your cart is empty.</p>' +
                '  <p><a class="btn-secondary" href="menu.html" style="margin-top:1rem">Browse the menu</a></p>' +
                '</li>';
        } else {
            list.innerHTML = lines.map(function (line) {
                var dish = dishById(line.id);
                return '' +
                    '<li class="cart-item">' +
                    '  <img src="' + dish.img + '" alt="' + dish.name + '" width="64" height="64" loading="lazy">' +
                    '  <div class="cart-item-info">' +
                    '    <h4>' + dish.name + '</h4>' +
                    '    <span class="cart-item-price">' + money(dish.price) + '</span>' +
                    '    <div class="cart-item-qty">' +
                    '      <button type="button" data-action="dec" data-id="' + dish.id + '" aria-label="One less ' + dish.name + '">&minus;</button>' +
                    '      <span>' + line.qty + '</span>' +
                    '      <button type="button" data-action="inc" data-id="' + dish.id + '" aria-label="One more ' + dish.name + '">+</button>' +
                    '    </div>' +
                    '  </div>' +
                    '  <button type="button" class="cart-item-remove" data-action="remove" data-id="' + dish.id + '" aria-label="Remove ' + dish.name + '">' +
                    '    <i class="fa-solid fa-trash-can"></i>' +
                    '  </button>' +
                    '</li>';
            }).join('');
        }

        drawer.querySelector('.cart-total-value').textContent = money(cartTotal(lines));

        var orderText = lines.length
            ? 'Hello LuxResto, I would like to order:%0A' +
              lines.map(function (line) {
                  var dish = dishById(line.id);
                  return '- ' + line.qty + ' x ' + dish.name + ' (' + money(dish.price * line.qty) + ')';
              }).join('%0A') +
              '%0A%0ATotal: ' + encodeURIComponent(money(cartTotal(lines))) +
              '%0A%0AName: %0AAddress: '
            : '';

        orderLink.href = lines.length
            ? 'https://wa.me/' + restaurant.phoneIntl + '?text=' + orderText
            : 'https://wa.me/' + restaurant.phoneIntl;
        orderLink.setAttribute('aria-disabled', lines.length ? 'false' : 'true');
        orderLink.style.opacity = lines.length ? '1' : '0.55';
        orderLink.style.pointerEvents = lines.length ? 'auto' : 'none';

        callLink.href = 'tel:+' + restaurant.phoneIntl;
    }

    function openCart() {
        buildDrawer();
        renderCart();
        lastFocused = document.activeElement;
        backdrop.classList.add('open');
        drawer.classList.add('open');
        drawer.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        var closeBtn = drawer.querySelector('.cart-close');
        if (closeBtn) closeBtn.focus();
    }

    function closeCart() {
        if (!drawer) return;
        backdrop.classList.remove('open');
        drawer.classList.remove('open');
        drawer.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    }

    function syncBadges() {
        var count = cartCount(readCart());
        document.querySelectorAll('[data-cart-count]').forEach(function (el) {
            el.textContent = count;
            el.setAttribute('aria-label', count === 1 ? '1 item in cart' : count + ' items in cart');
        });
    }

    function addToCart(id, qty) {
        var dish = dishById(id);
        if (!dish) return;
        var lines = readCart();
        var line = lines.find(function (l) { return String(l.id) === String(dish.id); });
        if (line) {
            line.qty = Math.min(20, line.qty + (qty || 1));
        } else {
            lines.push({ id: dish.id, qty: qty || 1 });
        }
        writeCart(lines);
        syncBadges();
        renderCart();
        toast(dish.name + ' added to your cart');
    }

    /* ---------- dish cards ---------- */
    function dishCard(dish) {
        return '' +
            '<article class="dish-card">' +
            '  <a class="dish-card-media" href="dish-details.html?id=' + dish.id + '" aria-label="View ' + dish.name + '">' +
            '    <img src="' + dish.img + '" alt="' + dish.name + '" width="900" height="675" loading="lazy" decoding="async">' +
            '    <span class="dish-card-cat">' + dish.category + '</span>' +
            '  </a>' +
            '  <div class="dish-card-body">' +
            '    <div class="dish-card-header">' +
            '      <h3><a href="dish-details.html?id=' + dish.id + '">' + dish.name + '</a></h3>' +
            '      <span class="rating"><i class="fa-solid fa-star"></i> ' + dish.rating.toFixed(1) + '</span>' +
            '    </div>' +
            '    <p class="price">' + money(dish.price) + '</p>' +
            '    <button type="button" class="btn-primary" data-add="' + dish.id + '">' +
            '      <i class="fa-solid fa-cart-plus"></i> Add to Cart' +
            '    </button>' +
            '  </div>' +
            '</article>';
    }

    function renderInto(container, list) {
        container.innerHTML = list.map(dishCard).join('');
    }

    /* Delegated "Add to Cart" for every rendered grid */
    document.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-add]');
        if (!btn) return;
        addToCart(btn.getAttribute('data-add'), 1);
    });

    /* ---------- menu page ---------- */
    function setupMenu() {
        var container = document.getElementById('full-menu-container');
        if (!container) return;

        var searchInput = document.getElementById('menu-search');
        var priceSort = document.getElementById('price-sort');
        var ratingSort = document.getElementById('rating-sort');
        var countEl = document.getElementById('results-count');
        var emptyEl = document.getElementById('menu-empty');
        var catButtons = Array.prototype.slice.call(document.querySelectorAll('.cat-btn'));

        var state = { category: 'all', query: '', price: 'default', rating: 'default' };

        var params = new URLSearchParams(window.location.search);
        var initialQuery = params.get('q');
        if (initialQuery) {
            state.query = initialQuery;
            if (searchInput) searchInput.value = initialQuery;
        }

        function apply() {
            var list = dishes.slice();

            if (state.category !== 'all') {
                list = list.filter(function (d) { return d.category === state.category; });
            }

            if (state.query.trim()) {
                var q = state.query.trim().toLowerCase();
                list = list.filter(function (d) {
                    return d.name.toLowerCase().indexOf(q) !== -1 ||
                        d.category.toLowerCase().indexOf(q) !== -1 ||
                        d.ingredients.join(' ').toLowerCase().indexOf(q) !== -1;
                });
            }

            if (state.rating === 'top-rated') {
                list = list.filter(function (d) { return d.rating >= 4.8; });
            }

            if (state.price === 'low-to-high') {
                list.sort(function (a, b) { return a.price - b.price; });
            } else if (state.price === 'high-to-low') {
                list.sort(function (a, b) { return b.price - a.price; });
            } else if (state.rating === 'top-rated') {
                list.sort(function (a, b) { return b.rating - a.rating; });
            }

            renderInto(container, list);

            if (countEl) {
                countEl.textContent = list.length === 1 ? '1 dish' : list.length + ' dishes';
            }
            if (emptyEl) {
                emptyEl.classList.toggle('visible', list.length === 0);
            }
        }

        catButtons.forEach(function (btn) {
            btn.addEventListener('click', function () {
                catButtons.forEach(function (b) { b.classList.remove('active'); });
                btn.classList.add('active');
                state.category = btn.getAttribute('data-category');
                apply();
            });
        });

        if (searchInput) {
            searchInput.addEventListener('input', function (event) {
                state.query = event.target.value;
                apply();
            });
        }

        if (priceSort) {
            priceSort.addEventListener('change', function (event) {
                state.price = event.target.value;
                apply();
            });
        }

        if (ratingSort) {
            ratingSort.addEventListener('change', function (event) {
                state.rating = event.target.value;
                apply();
            });
        }

        apply();
    }

    /* ---------- dish details page ---------- */
    function setupDishPage() {
        var title = document.getElementById('detail-title');
        if (!title) return;

        var params = new URLSearchParams(window.location.search);
        var id = params.get('id');
        var dish = dishById(id) || dishes[0];

        document.title = dish.name + ' | LuxResto';

        document.getElementById('detail-img').src = dish.img;
        document.getElementById('detail-img').alt = dish.name;
        document.getElementById('detail-category').textContent = dish.category;
        title.textContent = dish.name;
        document.getElementById('detail-rating').textContent = dish.rating.toFixed(1);
        document.getElementById('detail-price').textContent = money(dish.price);
        document.getElementById('detail-calories').innerHTML =
            '<i class="fa-solid fa-fire"></i> ' + dish.calories + ' Cal';
        document.getElementById('detail-description').textContent = dish.description;
        document.getElementById('detail-ingredients').innerHTML = dish.ingredients
            .map(function (item) { return '<span>' + item + '</span>'; })
            .join('');
        document.getElementById('crumb-current').textContent = dish.name;

        var qtyInput = document.getElementById('qty-input');
        var addBtn = document.getElementById('btn-add-detail-cart');

        document.getElementById('qty-minus').addEventListener('click', function () {
            qtyInput.value = Math.max(1, (parseInt(qtyInput.value, 10) || 1) - 1);
        });
        document.getElementById('qty-plus').addEventListener('click', function () {
            qtyInput.value = Math.min(20, (parseInt(qtyInput.value, 10) || 1) + 1);
        });

        addBtn.addEventListener('click', function () {
            var qty = Math.max(1, Math.min(20, parseInt(qtyInput.value, 10) || 1));
            addToCart(dish.id, qty);
        });

        var related = document.getElementById('related-container');
        if (related) {
            var others = dishes.filter(function (d) { return d.id !== dish.id; });
            var sameCat = others.filter(function (d) { return d.category === dish.category; });
            var picks = sameCat.concat(others.filter(function (d) { return d.category !== dish.category; })).slice(0, 3);
            renderInto(related, picks);
        }
    }

    /* ---------- home page popular dishes ---------- */
    function setupHome() {
        var popular = document.getElementById('popular-container');
        if (popular) {
            renderInto(popular, dishes.slice(0, 3));
        }
    }

    /* ---------- reservation page ---------- */
    function setupReservation() {
        var form = document.getElementById('booking-form');
        if (!form) return;

        var dateInput = document.getElementById('res-date');
        var timeSelect = document.getElementById('res-time');
        var phoneInput = document.getElementById('res-phone');
        var success = document.getElementById('booking-success');

        function isoDate(date) {
            var copy = new Date(date.getTime());
            copy.setMinutes(copy.getMinutes() - copy.getTimezoneOffset());
            return copy.toISOString().slice(0, 10);
        }

        var today = new Date();
        var maxDate = new Date(today.getTime());
        maxDate.setDate(maxDate.getDate() + 60);

        dateInput.min = isoDate(today);
        dateInput.max = isoDate(maxDate);

        /* Mon-Fri 12:00-23:00, Sat-Sun 13:00-24:00 (last seating 30 minutes before close) */
        function slotsFor(dateString) {
            var day = dateString ? new Date(dateString + 'T12:00:00').getDay() : today.getDay();
            var weekend = day === 0 || day === 6;
            var openMinutes = weekend ? 13 * 60 : 12 * 60;
            var closeMinutes = weekend ? 24 * 60 : 23 * 60;
            var slots = [];
            for (var m = openMinutes; m <= closeMinutes - 30; m += 30) {
                var h = Math.floor(m / 60);
                var mins = m % 60;
                var value = String(h).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
                var label = ((h % 12) || 12) + ':' + String(mins).padStart(2, '0') + ' ' + (h >= 12 && h < 24 ? 'PM' : 'AM');
                slots.push({ value: value, label: label });
            }
            return slots;
        }

        function fillTimes() {
            var previous = timeSelect.value;
            var slots = slotsFor(dateInput.value);
            timeSelect.innerHTML = '<option value="">Select a time</option>' +
                slots.map(function (s) {
                    return '<option value="' + s.value + '">' + s.label + '</option>';
                }).join('');
            if (previous && slots.some(function (s) { return s.value === previous; })) {
                timeSelect.value = previous;
            }
        }

        fillTimes();
        dateInput.addEventListener('change', fillTimes);

        function setError(id, show) {
            var el = document.getElementById(id);
            if (el) el.classList.toggle('visible', !!show);
        }

        form.addEventListener('submit', function (event) {
            event.preventDefault();

            var valid = true;

            if (!dateInput.value || dateInput.value < dateInput.min || dateInput.value > dateInput.max) {
                setError('err-date', true);
                valid = false;
            } else {
                setError('err-date', false);
            }

            if (!timeSelect.value) {
                setError('err-time', true);
                valid = false;
            } else {
                setError('err-time', false);
            }

            var phone = phoneInput.value.replace(/[\s-]/g, '');
            if (!/^01[0-9]{9}$/.test(phone)) {
                setError('err-phone', true);
                valid = false;
            } else {
                setError('err-phone', false);
            }

            if (!valid) {
                var firstError = form.querySelector('.form-error.visible');
                if (firstError) firstError.scrollIntoView({ block: 'center', behavior: 'smooth' });
                return;
            }

            var booking = {
                ref: 'LR-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
                name: document.getElementById('res-name').value.trim(),
                phone: phone,
                email: document.getElementById('res-email').value.trim(),
                guests: document.getElementById('res-guests').value,
                date: dateInput.value,
                time: timeSelect.value,
                notes: document.getElementById('res-notes').value.trim()
            };

            try {
                localStorage.setItem('luxresto_booking', JSON.stringify(booking));
            } catch (err) { /* ignore */ }

            var readableDate = new Date(booking.date + 'T12:00:00').toLocaleDateString('en-GB', {
                weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
            });
            var readableTime = timeSelect.options[timeSelect.selectedIndex].text;

            document.getElementById('success-ref').textContent = booking.ref;
            document.getElementById('success-when').textContent = readableDate + ' at ' + readableTime;
            document.getElementById('success-guests').textContent =
                booking.guests + (booking.guests === '1' ? ' guest' : ' guests');

            var waText = encodeURIComponent(
                'Hello LuxResto, I booked a table.\n' +
                'Reference: ' + booking.ref + '\n' +
                'Name: ' + booking.name + '\n' +
                'Date: ' + readableDate + ' at ' + readableTime + '\n' +
                'Guests: ' + booking.guests +
                (booking.notes ? '\nNotes: ' + booking.notes : '')
            );
            document.getElementById('success-wa').href = 'https://wa.me/' + restaurant.phoneIntl + '?text=' + waText;
            document.getElementById('success-call').href = 'tel:+' + restaurant.phoneIntl;

            form.style.display = 'none';
            success.classList.add('visible');
            success.scrollIntoView({ block: 'center', behavior: 'smooth' });

            var again = document.getElementById('success-again');
            again.addEventListener('click', function () {
                success.classList.remove('visible');
                form.style.display = '';
                form.reset();
                fillTimes();
                form.scrollIntoView({ block: 'start', behavior: 'smooth' });
            });
        });
    }

    /* ---------- header: nav toggle, search, cart button ---------- */
    function setupHeader() {
        var toggle = document.querySelector('.nav-toggle');
        var nav = document.querySelector('.site-nav');
        if (toggle && nav) {
            toggle.addEventListener('click', function () {
                var open = nav.classList.toggle('open');
                toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
                var icon = toggle.querySelector('i');
                if (icon) {
                    icon.className = open ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
                }
            });
        }

        document.querySelectorAll('[data-open-cart]').forEach(function (btn) {
            btn.addEventListener('click', openCart);
        });

        var headerSearch = document.getElementById('header-search-form');
        if (headerSearch) {
            headerSearch.addEventListener('submit', function (event) {
                event.preventDefault();
                var input = headerSearch.querySelector('input');
                var q = input ? input.value.trim() : '';
                window.location.href = 'menu.html' + (q ? '?q=' + encodeURIComponent(q) : '');
            });
        }

        var year = document.getElementById('year');
        if (year) year.textContent = new Date().getFullYear();
    }

    document.addEventListener('DOMContentLoaded', function () {
        setupHeader();
        setupHome();
        setupMenu();
        setupDishPage();
        setupReservation();
        syncBadges();
        renderCart();
    });
})();
