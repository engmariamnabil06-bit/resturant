document.addEventListener('DOMContentLoaded', () => {
    // 1. LocalStorage Cart Initialization
    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    updateCartCount();

    // 2. Render Popular Dishes on Home Page
    const popularContainer = document.getElementById('popular-container');
    if (popularContainer) {
        renderDishes(dishes.slice(0, 3), popularContainer);
    }

    // 3. Render Full Menu Page
    const fullMenuContainer = document.getElementById('full-menu-container');
    if (fullMenuContainer) {
        renderDishes(dishes, fullMenuContainer);
        setupFilterEvents();
    }

    // 4. Render Related Dishes on Details Page
    const relatedContainer = document.getElementById('related-container');
    if (relatedContainer) {
        renderDishes(dishes.slice(0, 3), relatedContainer);
    }

    // Function to render dishes HTML
    function renderDishes(dishArray, container) {
        container.innerHTML = dishArray.map(dish => `
            <div class="dish-card">
                <img src="${dish.img}" alt="${dish.name}">
                <div class="dish-card-body">
                    <div class="dish-card-header">
                        <h3>${dish.name}</h3>
                        <span class="rating"><i class="fa-solid fa-star"></i> ${dish.rating}</span>
                    </div>
                    <p class="price">$${dish.price.toFixed(2)}</p>
                    <button class="btn-primary" onclick="addToCart(${dish.id})">Add to Cart</button>
                </div>
            </div>
        `).join('');
    }

    // Add to Cart Logic
    window.addToCart = function(dishId) {
        const item = dishes.find(d => d.id === dishId);
        if (item) {
            cart.push(item);
            localStorage.setItem('cart', JSON.stringify(cart));
            updateCartCount();
            alert(`${item.name} has been added to your cart!`);
        }
    };

    function updateCartCount() {
        const cartCountEl = document.getElementById('cart-count');
        if (cartCountEl) {
            cartCountEl.innerText = cart.length;
        }
    }

    // Category Tabs & Search Logic
    function setupFilterEvents() {
        const categoryBtns = document.querySelectorAll('.cat-btn');
        const searchInput = document.getElementById('menu-search');
        const priceSort = document.getElementById('price-sort');

        categoryBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                categoryBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                
                const cat = e.target.getAttribute('data-category');
                let filtered = cat === 'all' ? dishes : dishes.filter(d => d.category === cat);
                renderDishes(filtered, fullMenuContainer);
            });
        });

        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.toLowerCase();
                const searched = dishes.filter(d => d.name.toLowerCase().includes(query));
                renderDishes(searched, fullMenuContainer);
            });
        }
    }

    // Booking Form Submit Validation
    const bookingForm = document.getElementById('booking-form');
    if (bookingForm) {
        bookingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            alert('Thank you! Your table reservation has been confirmed. We look forward to serving you!');
            bookingForm.reset();
        });
    }
});