(function() {
	// src/scripts/util.ts
	const all = (s, root = document) => [...root.querySelectorAll(s)];
	const one = (s, root = document) => root.querySelector(s);
	const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
	const naira$1 = (n) => `₦${Math.round(n).toLocaleString("en-NG")}`;
	const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
	/** Choices carried in the address, such as /donate/?amount=5000. The packed preview sets its own. */
	const query = () => new URLSearchParams(window.previewQuery ?? location.search);
	/** Shows messages beside their fields, links them for screen readers and moves focus to the first one. */
	function showErrors(form, errors) {
		all("[data-error]", form).forEach((p) => {
			const key = p.dataset.error;
			const field = one(`[name="${key}"]`, form);
			p.textContent = errors[key] ?? "";
			if (errors[key]) {
				field.setAttribute("aria-invalid", "true");
				field.setAttribute("aria-describedby", p.id);
			} else {
				field.removeAttribute("aria-invalid");
				field.removeAttribute("aria-describedby");
			}
		});
		const first = Object.keys(errors)[0];
		if (first) one(`[name="${first}"]`, form).focus();
		return !first;
	}
	// src/scripts/store.ts
	/**
	* The demo store's memory: cart, wishlist, a pretend profile and pretend orders. Everything stays in this
	* browser's localStorage (or in memory if storage is blocked). Nothing is sent anywhere.
	*/
	const KEY$1 = "glow-botanics-demo";
	const empty = () => ({
		cart: [],
		wish: [],
		profile: null,
		orders: [],
		address: null,
		promo: "",
		zone: "lagos"
	});
	let mem = null;
	function load() {
		if (mem) return mem;
		try {
			mem = {
				...empty(),
				...JSON.parse(localStorage.getItem(KEY$1) || "{}")
			};
		} catch {
			mem = empty();
		}
		return mem;
	}
	function save(change) {
		mem = {
			...load(),
			...change
		};
		try {
			localStorage.setItem(KEY$1, JSON.stringify(mem));
		} catch {}
		document.dispatchEvent(new CustomEvent("store:change"));
	}
	function clearAll() {
		mem = empty();
		try {
			localStorage.removeItem(KEY$1);
		} catch {}
		document.dispatchEvent(new CustomEvent("store:change"));
	}
	let items = null;
	const catalogue = () => items ??= Object.fromEntries(JSON.parse(one("[data-catalogue]").dataset.catalogue).map((i) => [i.id, i]));
	const item = (id) => catalogue()[id];
	/** A small linked mockup of a product, cloned from the page so it works in every version of the site. */
	const thumb = (id) => {
		const t = one("[data-thumbs]").content.querySelector(`[data-thumb="${id}"]`).cloneNode(true);
		t.setAttribute("tabindex", "-1");
		t.setAttribute("aria-hidden", "true");
		return t;
	};
	const link = (id, text) => {
		const a = thumb(id);
		a.removeAttribute("tabindex");
		a.removeAttribute("aria-hidden");
		a.className = "item-link";
		a.replaceChildren(text ?? item(id).name);
		return a;
	};
	/** The price of one unit of a cart line, for the size chosen. */
	const unit = (l) => {
		const p = item(l.id);
		return (p.sizes.find((s) => s.label === l.size) ?? p.sizes[0]).price;
	};
	const cart = () => load().cart.filter((l) => item(l.id));
	const count = () => cart().reduce((n, l) => n + l.qty, 0);
	const subtotal = (lines = cart()) => lines.reduce((n, l) => n + unit(l) * l.qty, 0);
	const same = (a, b) => a.id === b.id && a.size === b.size;
	function add(line) {
		const lines = cart();
		const hit = lines.find((l) => same(l, line));
		if (hit) hit.qty = Math.min(10, hit.qty + line.qty);
		else lines.push(line);
		save({ cart: lines });
	}
	function setQty(line, qty) {
		save({ cart: cart().map((l) => same(l, line) ? {
			...l,
			qty
		} : l).filter((l) => l.qty > 0) });
	}
	function toggleWish(id) {
		const w = load().wish;
		save({ wish: w.includes(id) ? w.filter((x) => x !== id) : [...w, id] });
		return load().wish.includes(id);
	}
	// src/scripts/shell.ts
	/** Marks saved pieces on whatever is on the page now. */
	function syncWish() {
		const w = load().wish;
		all("[data-wish]").forEach((b) => {
			const on = w.includes(b.dataset.wish);
			b.setAttribute("aria-pressed", String(on));
			const label = b.querySelector(".sr, [data-wish-label]");
			if (label?.matches("[data-wish-label]")) label.textContent = on ? "Saved to wishlist" : "Save to wishlist";
		});
	}
	let lastFocus = null;
	/** The "added to cart" panel. */
	function showAdded(line) {
		const d = one("[data-drawer]");
		const p = item(line.id);
		const box = one("[data-drawer-item]", d);
		const info = document.createElement("div");
		info.innerHTML = "<p class=\"di-name\"></p><p class=\"di-meta\"></p><p class=\"di-price\"></p>";
		one(".di-name", info).textContent = p.name;
		one(".di-meta", info).textContent = [line.size, `Qty ${line.qty}`].join(" · ");
		one(".di-price", info).textContent = `${naira$1(unit(line) * line.qty)} (sample price)`;
		box.replaceChildren(thumb(line.id), info);
		one("[data-drawer-total]", d).textContent = naira$1(subtotal());
		lastFocus = document.activeElement;
		d.hidden = false;
		requestAnimationFrame(() => d.classList.add("open"));
		one("[data-drawer-close]", d).focus({ preventScroll: true });
	}
	function hideDrawer() {
		const d = one("[data-drawer]");
		if (d.hidden) return;
		d.classList.remove("open");
		d.hidden = true;
		lastFocus?.focus({ preventScroll: true });
	}
	/** Header, phone menu, cart count, wishlist hearts, the drawer and footer sign-up. Runs once per page load. */
	function initShell() {
		const head = one("[data-head]");
		const btn = one("[data-menu]");
		const wide = matchMedia("(min-width: 1000px)");
		const setMenu = (open) => {
			btn.setAttribute("aria-expanded", String(open));
			one("[data-menu-label]", btn).textContent = open ? "Close menu" : "Menu";
			head.classList.toggle("open", open);
			document.documentElement.classList.toggle("menu-open", open);
		};
		btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
		head.addEventListener("click", (e) => {
			if (e.target.closest("a")) setMenu(false);
		});
		head.addEventListener("focusout", (e) => {
			if (e.relatedTarget && !head.contains(e.relatedTarget)) setMenu(false);
		});
		document.addEventListener("keydown", (e) => {
			if (e.key !== "Escape") return;
			if (head.classList.contains("open")) {
				setMenu(false);
				btn.focus();
			}
			hideDrawer();
		});
		wide.addEventListener("change", () => setMenu(false));
		const stick = () => head.classList.toggle("stuck", scrollY > 60);
		addEventListener("scroll", stick, { passive: true });
		stick();
		const badge = one("[data-cart-count]");
		let prev = -1;
		const paint = () => {
			const n = count();
			if (prev >= 0 && n > prev && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
				const b = badge.closest(".cart-btn");
				b.classList.remove("bump");
				b.offsetWidth;
				b.classList.add("bump");
			}
			badge.textContent = `(${n})`;
			badge.setAttribute("aria-label", `${n} ${n === 1 ? "item" : "items"}`);
			prev = n;
			syncWish();
		};
		document.addEventListener("store:change", paint);
		addEventListener("storage", () => location.reload());
		paint();
		document.addEventListener("click", (e) => {
			const t = e.target;
			const w = t.closest("[data-wish]");
			if (w) {
				const on = toggleWish(w.dataset.wish);
				w.classList.remove("pop");
				w.offsetWidth;
				if (on) w.classList.add("pop");
			}
			const quick = t.closest("[data-quick]");
			if (quick) {
				const line = {
					id: quick.dataset.quick,
					size: item(quick.dataset.quick).sizes[0].label,
					qty: 1
				};
				add(line);
				showAdded(line);
			}
			if (t.closest("[data-drawer-close]") || t.closest("[data-drawer] a")) hideDrawer();
		});
		const news = one("[data-news]");
		news.addEventListener("submit", (e) => {
			e.preventDefault();
			const v = news.elements.namedItem("email").value.trim();
			const ok = showErrors(news, emailOk(v) ? {} : { email: "Enter an email address, such as name@example.com." });
			one("[data-news-ok]", news).textContent = ok ? "Thank you. This is a demo, so nothing was sent or saved." : "";
			if (ok) news.reset();
		});
	}
	// src/scripts/motion.ts
	/** Splits a heading into words so they can rise in one after another. Screen readers get the plain text. */
	function split(el) {
		if (el.dataset.done) return;
		el.dataset.done = "1";
		const text = el.textContent.trim();
		el.setAttribute("aria-label", text);
		el.classList.add("split");
		el.replaceChildren(...text.split(/\s+/).flatMap((word, i) => {
			const w = document.createElement("span");
			w.className = "w";
			w.setAttribute("aria-hidden", "true");
			const inner = document.createElement("span");
			inner.textContent = word;
			inner.style.setProperty("--d", `${i * 55}ms`);
			w.append(inner);
			return [w, document.createTextNode(" ")];
		}));
	}
	/**
	* Scroll reveals: words rise, blocks fade up, photos unveil. Only what is still below the screen waits, and
	* nothing waits at all for visitors who ask for reduced motion.
	*/
	function initMotion(root = document) {
		if (calm() || !("IntersectionObserver" in window)) return;
		all("[data-split]", root).forEach(split);
		const els = all("[data-split], [data-reveal], [data-unveil], [data-stagger] > *", root);
		const io = new IntersectionObserver((entries) => entries.forEach((e) => {
			if (!e.isIntersecting) return;
			const el = e.target;
			el.classList.remove("wait");
			el.classList.add("in");
			io.unobserve(el);
		}), { rootMargin: "0px 0px -10% 0px" });
		els.forEach((el) => {
			const top = el.getBoundingClientRect().top;
			if (el.parentElement?.hasAttribute("data-stagger")) el.style.setProperty("--d", `${[...el.parentElement.children].indexOf(el) % 4 * 90}ms`);
			if (top > innerHeight * .95) {
				el.classList.add("wait");
				io.observe(el);
			} else el.classList.add("in");
		});
	}
	/** Horizontal product rows with previous and next buttons. */
	function initRails(root = document) {
		all("[data-rail]", root).forEach((rail) => {
			const track = rail.querySelector("[data-rail-track]");
			const [prev, next] = all("[data-rail-btn]", rail);
			const step = () => Math.max(260, track.clientWidth * .8);
			const update = () => {
				prev.disabled = track.scrollLeft < 8;
				next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
			};
			prev.addEventListener("click", () => track.scrollBy({
				left: -step(),
				behavior: calm() ? "instant" : "smooth"
			}));
			next.addEventListener("click", () => track.scrollBy({
				left: step(),
				behavior: calm() ? "instant" : "smooth"
			}));
			track.addEventListener("scroll", update, { passive: true });
			update();
		});
	}
	/** A slow drift on hero and lookbook photos as the page scrolls. Never with reduced motion. */
	let drifting = [];
	let listening = false;
	function initDrift(root = document) {
		if (calm()) return;
		drifting = all("[data-drift]", root);
		let frame = 0;
		const tick = () => {
			frame = 0;
			drifting.forEach((el) => {
				const r = el.getBoundingClientRect();
				if (r.bottom < 0 || r.top > innerHeight) return;
				const t = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
				el.style.setProperty("--drift", `${(t * -36).toFixed(1)}px`);
			});
		};
		if (!listening) addEventListener("scroll", () => {
			if (!frame) frame = requestAnimationFrame(tick);
		}, { passive: true });
		listening = true;
		tick();
	}
	// src/scripts/shop.ts
	/**
	* Shop filters: category, skin need, hero ingredient, product type, highlights and price, plus sorting.
	* Works on the cards already in the page, and reads choices from the address, such as /shop/?concern=dry.
	*/
	function initShop(root) {
		const form = one("[data-filters]", root);
		const grid = one("[data-grid]", root);
		const cards = all("[data-card]", grid);
		const status = one("[data-count]", root);
		const empty = one("[data-empty]", root);
		const sort = one("[data-sort]", root);
		const range = one("input[name=\"max\"]", form);
		const rangeOut = one("[data-max-out]", form);
		const panel = one("[data-filter-panel]", root);
		const toggle = one("[data-filter-toggle]", root);
		const active = one("[data-active]", root);
		const title = document.querySelector("main [data-shop-title]");
		const checked = (name) => all(`input[name="${name}"]:checked`, form).map((i) => i.value);
		const chip = (text, undo) => {
			const b = document.createElement("button");
			b.type = "button";
			b.className = "chip-x";
			b.textContent = text;
			b.setAttribute("aria-label", `Remove filter: ${text}`);
			b.addEventListener("click", () => {
				undo();
				apply(true);
				status.focus();
			});
			return b;
		};
		const apply = (animate) => {
			const f = {
				cat: checked("cat"),
				concern: checked("concern"),
				ing: checked("ing"),
				type: checked("type"),
				tag: checked("tag")
			};
			const max = Number(range.value);
			rangeOut.textContent = max >= Number(range.max) ? "Any price" : `Up to ${naira$1(max)}`;
			let shown = 0;
			cards.forEach((c) => {
				const d = c.dataset;
				const on = (!f.cat.length || f.cat.includes(d.cat)) && (!f.concern.length || d.concerns.split("|").some((x) => f.concern.includes(x))) && (!f.ing.length || d.ings.split("|").some((x) => f.ing.includes(x))) && (!f.type.length || f.type.includes(d.type)) && (!f.tag.includes("new") || d.new === "1") && (!f.tag.includes("best") || d.best === "1") && Number(d.price) <= max;
				const was = !c.hidden;
				c.hidden = !on;
				if (on) shown++;
				if (on && !was && animate && !calm()) c.animate([{
					opacity: 0,
					transform: "translateY(18px) scale(.98)"
				}, {
					opacity: 1,
					transform: "none"
				}], {
					duration: 520,
					delay: Math.min(shown, 8) * 30,
					easing: "cubic-bezier(.2,.7,.15,1)",
					fill: "backwards"
				});
			});
			status.textContent = `${shown} ${shown === 1 ? "product" : "products"}`;
			empty.hidden = shown > 0;
			const chips = all("input:checked", form).map((i) => chip(i.dataset.label ?? i.value, () => {
				i.checked = false;
			}));
			if (max < Number(range.max)) chips.push(chip(rangeOut.textContent, () => {
				range.value = range.max;
			}));
			active.replaceChildren(...chips);
			active.hidden = chips.length === 0;
			if (title) {
				const one1 = (n) => {
					const x = all(`input[name="${n}"]:checked`, form);
					return x.length === 1 ? x[0].dataset.title ?? x[0].dataset.label : "";
				};
				title.textContent = one1("cat") || one1("concern") || one1("ing") || (f.tag.length === 1 ? f.tag[0] === "new" ? "New in" : "Best sellers" : "") || "Shop all";
			}
		};
		const order = () => {
			const by = sort.value;
			const val = (c) => by === "low" ? Number(c.dataset.price) : by === "high" ? -Number(c.dataset.price) : by === "rating" ? -Number(c.dataset.rating) : by === "new" ? (c.dataset.new ? 0 : 1) * 100 + Number(c.dataset.order) : Number(c.dataset.order);
			[...cards].sort((a, b) => val(a) - val(b)).forEach((c) => grid.append(c));
		};
		form.addEventListener("change", () => apply(true));
		range.addEventListener("input", () => apply(false));
		sort.addEventListener("change", () => {
			order();
			apply(false);
		});
		form.addEventListener("reset", () => setTimeout(() => apply(true)));
		toggle.addEventListener("click", () => {
			const open = toggle.getAttribute("aria-expanded") !== "true";
			toggle.setAttribute("aria-expanded", String(open));
			panel.classList.toggle("open", open);
		});
		const q = query();
		const pick = (name, value) => {
			if (!value) return;
			value.split(",").forEach((v) => {
				const input = form.querySelector(`input[name="${name}"][value="${CSS.escape(v)}"]`);
				if (input) input.checked = true;
			});
		};
		pick("cat", q.get("category"));
		pick("concern", q.get("concern"));
		pick("ing", q.get("ingredient"));
		pick("type", q.get("type"));
		pick("tag", q.get("tag"));
		if (q.get("sort")) {
			sort.value = q.get("sort");
			order();
		}
		apply(false);
	}
	/** Product page: gallery, size choice (with its price), quantity and the demo "Add to cart". */
	function initProduct(root) {
		const id = root.dataset.pdp;
		const p = item(id);
		const mains = all("[data-shot]", root);
		all("[data-show]", root).forEach((b) => b.addEventListener("click", () => {
			all("[data-show]", root).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
			mains.forEach((m) => m.classList.toggle("on", m.dataset.shot === b.dataset.show));
		}));
		const form = one("[data-buy]", root);
		const sizeOut = one("[data-size-out]", form);
		const priceOut = one("[data-price-out]", root);
		const qty = one("input[name=\"qty\"]", form);
		const total = one("[data-line-total]", form);
		const size = () => new FormData(form).get("size") || p.sizes[0].label;
		const price = () => (p.sizes.find((s) => s.label === size()) ?? p.sizes[0]).price;
		const paint = () => {
			sizeOut.textContent = size();
			priceOut.textContent = naira$1(price());
			const n = Math.min(10, Math.max(1, Number(qty.value) || 1));
			total.textContent = n > 1 ? `${n} × ${naira$1(price())} = ${naira$1(n * price())}` : "";
		};
		form.addEventListener("change", paint);
		qty.addEventListener("input", paint);
		all("[data-step]", form).forEach((b) => b.addEventListener("click", () => {
			qty.value = String(Math.min(10, Math.max(1, Number(qty.value || 1) + Number(b.dataset.step))));
			paint();
		}));
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const line = {
				id,
				size: size(),
				qty: Math.min(10, Math.max(1, Number(qty.value) || 1))
			};
			add(line);
			const btn = one("button[type=\"submit\"]", form);
			btn.classList.add("done");
			setTimeout(() => btn.classList.remove("done"), 1600);
			showAdded(line);
		});
		paint();
	}
	// src/data/site.ts
	const contact = {
		address: "00 Sample Road, Yaba, Lagos (placeholder)",
		email: "hello@glowbotanics.example",
		phone: "+234 000 000 0000 (placeholder)",
		whatsapp: "+234 000 000 0000 (placeholder)",
		hours: "Monday to Saturday, 9am to 6pm (sample hours)"
	};
	/** Delivery. Zones, fees and times are sample figures for the demo checkout. */
	const freeOver = 4e4;
	const zones = [
		{
			id: "lagos",
			name: "Lagos",
			fee: 2500,
			days: "1–2 working days"
		},
		{
			id: "southwest",
			name: "Ogun, Oyo, Osun, Ondo and Ekiti",
			fee: 3500,
			days: "2–3 working days"
		},
		{
			id: "abuja",
			name: "Abuja (FCT)",
			fee: 4e3,
			days: "2–4 working days"
		},
		{
			id: "south",
			name: "South South and South East",
			fee: 4500,
			days: "3–5 working days"
		},
		{
			id: "north",
			name: "Northern states",
			fee: 5e3,
			days: "4–6 working days"
		}
	];
	const methods = [
		{
			id: "standard",
			name: "Standard delivery",
			extra: 0,
			note: "Sample courier, times by state"
		},
		{
			id: "express",
			name: "Express delivery",
			extra: 3e3,
			note: "Next working day in Lagos and Abuja (sample)"
		},
		{
			id: "pickup",
			name: "Pick up from the Yaba studio",
			extra: 0,
			note: "Free, ready the next working day (sample)",
			free: true
		}
	];
	const promos = {
		DEMO10: .1,
		GLOW15: .15
	};
	const SOUTH = [
		"Abia",
		"Akwa Ibom",
		"Anambra",
		"Bayelsa",
		"Cross River",
		"Delta",
		"Ebonyi",
		"Edo",
		"Enugu",
		"Imo",
		"Rivers"
	];
	/** Which delivery zone a state falls in. */
	const zoneOf = (state) => state === "Lagos" ? "lagos" : [
		"Ogun",
		"Oyo",
		"Osun",
		"Ondo",
		"Ekiti"
	].includes(state) ? "southwest" : state.startsWith("FCT") ? "abuja" : SOUTH.includes(state) ? "south" : "north";
	`${freeOver.toLocaleString("en-NG")}`;
	// src/scripts/pricing.ts
	/** Sample totals for the demo cart and checkout. Fees, offers and codes are placeholders. */
	function totals(lines, promo, zone, method = "standard") {
		const sub = subtotal(lines);
		const rate = promos[promo] ?? 0;
		const discount = Math.round(sub * rate);
		const z = zones.find((x) => x.id === zone) ?? zones[0];
		const m = methods.find((x) => x.id === method) ?? methods[0];
		const free = m.free || method === "standard" && sub - discount >= 4e4;
		const delivery = lines.length === 0 ? 0 : free ? 0 : z.fee + m.extra;
		return {
			sub,
			discount,
			delivery,
			total: sub - discount + delivery,
			zone: z,
			method: m,
			free,
			gap: Math.max(0, freeOver - (sub - discount))
		};
	}
	// src/scripts/cart.ts
	/** One cart line, for the cart page (with controls) or a summary (without). */
	function lineRow(l, controls) {
		const p = item(l.id);
		const li = document.createElement("li");
		li.className = controls ? "cl" : "cl compact";
		const info = document.createElement("div");
		info.className = "cl-info";
		const name = document.createElement("p");
		name.className = "cl-name";
		name.append(link(l.id));
		const meta = document.createElement("p");
		meta.className = "cl-meta";
		meta.textContent = controls ? `${l.size}${p.includes.length ? ` · ${p.includes.length} products` : ""}` : `${l.size} · Qty ${l.qty}`;
		info.append(name, meta);
		const price = document.createElement("p");
		price.className = "cl-price";
		price.textContent = naira$1(unit(l) * l.qty);
		if (controls) {
			const row = document.createElement("div");
			row.className = "cl-controls";
			const label = `${p.name}, ${l.size}`;
			row.innerHTML = `<div class="stepper" role="group"><button type="button" data-q="-1"><span aria-hidden="true">−</span><span class="sr">One fewer</span></button><output aria-live="polite"></output><button type="button" data-q="1"><span aria-hidden="true">+</span><span class="sr">One more</span></button></div><button type="button" class="text-btn" data-remove>Remove</button>`;
			one(".stepper", row).setAttribute("aria-label", `Quantity of ${label}`);
			one("output", row).textContent = String(l.qty);
			one("[data-remove]", row).setAttribute("aria-label", `Remove ${label}`);
			all("[data-q]", row).forEach((b) => {
				b.disabled = b.dataset.q === "1" && l.qty >= 10;
				b.addEventListener("click", () => setQty(l, l.qty + Number(b.dataset.q)));
			});
			one("[data-remove]", row).addEventListener("click", () => setQty(l, 0));
			info.append(row);
		}
		li.append(thumb(l.id), info, price);
		return li;
	}
	/** Writes the sample totals into a summary block. */
	function fillTotals(box, t) {
		const set = (k, v) => {
			const el = box.querySelector(`[data-t="${k}"]`);
			if (el) el.textContent = v;
		};
		set("sub", naira$1(t.sub));
		set("discount", t.discount ? `−${naira$1(t.discount)}` : "₦0");
		set("delivery", t.sub === 0 ? "—" : t.delivery === 0 ? "Free" : naira$1(t.delivery));
		set("total", naira$1(t.total));
		const disc = box.querySelector("[data-t-row=\"discount\"]");
		if (disc) disc.hidden = !t.discount;
	}
	/** Cart page. */
	function initCart(root) {
		const list = one("[data-lines]", root);
		const full = one("[data-full]", root);
		const empty = one("[data-cart-empty]", root);
		const summary = one("[data-summary]", root);
		const zone = one("select[name=\"zone\"]", root);
		const promoForm = one("[data-promo]", root);
		const promoMsg = one("[data-promo-msg]", root);
		const bar = one("[data-free-bar]", root);
		zone.value = load().zone;
		const draw = () => {
			if (!root.isConnected) return;
			const lines = cart();
			full.hidden = lines.length === 0;
			empty.hidden = lines.length > 0;
			list.replaceChildren(...lines.map((l) => lineRow(l, true)));
			const t = totals(lines, load().promo, zone.value);
			fillTotals(summary, t);
			one("[data-count-line]", root).textContent = `${lines.reduce((n, l) => n + l.qty, 0)} items`;
			const fill = one(".free-fill", bar);
			bar.hidden = false;
			fill.style.width = `${Math.min(100, (t.sub - t.discount) / freeOver * 100)}%`;
			one("[data-free-text]", bar).textContent = t.gap > 0 ? `Add ${naira$1(t.gap)} more for free standard delivery (placeholder offer).` : "Your order qualifies for free standard delivery (placeholder offer).";
			const code = load().promo;
			if (code) promoMsg.textContent = `Code ${code} applied (sample discount).`;
		};
		zone.addEventListener("change", () => save({ zone: zone.value }));
		promoForm.addEventListener("submit", (e) => {
			e.preventDefault();
			const input = one("input", promoForm);
			const code = input.value.trim().toUpperCase();
			if (code in promos) {
				save({ promo: code });
				input.value = "";
			} else promoMsg.textContent = code ? `${code} is not a sample code. Try DEMO10.` : "Enter a code. Try DEMO10.";
		});
		document.addEventListener("store:change", draw);
		draw();
	}
	// src/scripts/checkout.ts
	/**
	* The demo checkout: contact and address, delivery, payment choice and review. It never asks for card
	* details, never contacts a payment or courier service, and "places" an order only in this browser.
	*/
	function initCheckout(root) {
		const form = one("[data-co-form]", root);
		const steps = all("[data-co-step]", form);
		const marks = all("[data-co-mark]", root);
		const summary = one("[data-summary]", root);
		const lines = one("[data-lines]", summary);
		const done = one("[data-co-done]", root);
		const emptyBox = one("[data-co-empty]", root);
		const layout = one("[data-co-layout]", root);
		let at = 0;
		const field = (n) => form.elements.namedItem(n);
		const saved = load();
		if (saved.profile) {
			field("email").value = saved.profile.email;
			field("name").value = saved.profile.name;
		}
		if (saved.address) [
			"name",
			"phone",
			"street",
			"city",
			"state"
		].forEach((k) => {
			if (saved.address[k]) field(k).value = saved.address[k];
		});
		const method = () => new FormData(form).get("method") || "standard";
		const zone = () => zoneOf(field("state").value || "Lagos");
		const draw = () => {
			if (!root.isConnected) return;
			const ls = cart();
			if (!ls.length && done.hidden) {
				layout.hidden = true;
				emptyBox.hidden = false;
				return;
			}
			lines.replaceChildren(...ls.map((l) => lineRow(l, false)));
			const t = totals(ls, load().promo, zone(), method());
			fillTotals(summary, t);
			methods.forEach((m) => {
				const out = form.querySelector(`[data-fee="${m.id}"]`);
				if (out) out.textContent = (() => {
					const x = totals(ls, load().promo, zone(), m.id);
					return x.delivery === 0 ? "Free" : naira$1(x.delivery);
				})();
			});
			one("[data-zone-days]", form).textContent = t.zone.days;
		};
		const go = (n) => {
			at = n;
			steps.forEach((s, i) => {
				s.hidden = i !== n;
			});
			marks.forEach((m, i) => {
				m.classList.toggle("on", i === n);
				m.classList.toggle("past", i < n);
				if (i === n) m.setAttribute("aria-current", "step");
				else m.removeAttribute("aria-current");
			});
			if (n === 3) review();
			const h = steps[n].querySelector("legend");
			h?.setAttribute("tabindex", "-1");
			h?.focus({ preventScroll: true });
			root.scrollIntoView({
				block: "start",
				behavior: "instant"
			});
		};
		const check = (n) => {
			const e = {};
			if (n === 0) {
				if (!emailOk(field("email").value.trim())) e.email = "Enter an email address, such as name@example.com.";
				if (!field("name").value.trim()) e.name = "Enter a name. A made-up one is fine.";
				if (!/^[+\d][\d\s-]{6,}$/.test(field("phone").value.trim())) e.phone = "Enter a phone number. Use a made-up one, such as 0800 000 0000.";
				if (!field("street").value.trim()) e.street = "Enter a street address. A made-up one is fine.";
				if (!field("city").value.trim()) e.city = "Enter a town or city.";
				if (!field("state").value) e.state = "Choose a state.";
			}
			if (n === 2 && !new FormData(form).get("payment")) e.payment = "Choose a demo payment option.";
			return showErrors(steps[n], e);
		};
		const review = () => {
			const d = new FormData(form);
			const t = totals(cart(), load().promo, zone(), method());
			const box = one("[data-review]", form);
			const pay = form.querySelector("input[name=\"payment\"]:checked");
			const rows = [
				["Contact", `${d.get("name")} · ${d.get("email")} · ${d.get("phone")}`],
				[method() === "pickup" ? "Collect from" : "Deliver to", method() === "pickup" ? "Glow Botanics studio, Yaba, Lagos (placeholder)" : `${d.get("street")}, ${d.get("city")}, ${d.get("state")}`],
				["Delivery", `${t.method.name}${method() === "pickup" ? "" : `, ${t.zone.days}`} (sample)`],
				["Payment", pay?.dataset.label ?? ""]
			];
			box.replaceChildren(...rows.map(([k, v]) => {
				const div = document.createElement("div");
				const dt = document.createElement("dt");
				dt.textContent = k;
				const dd = document.createElement("dd");
				dd.textContent = v;
				div.append(dt, dd);
				return div;
			}));
		};
		all("[data-next]", form).forEach((b) => b.addEventListener("click", () => {
			if (check(at)) go(at + 1);
		}));
		all("[data-back]", form).forEach((b) => b.addEventListener("click", () => go(at - 1)));
		marks.forEach((m, i) => m.querySelector("button")?.addEventListener("click", () => {
			if (i < at) go(i);
		}));
		form.addEventListener("change", draw);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			if (at < 3) {
				if (check(at)) go(at + 1);
				return;
			}
			if (!field("agree").checked) {
				showErrors(steps[3], { agree: "Tick the box to confirm you understand this is a demo." });
				return;
			}
			const d = new FormData(form);
			const ls = cart();
			const t = totals(ls, load().promo, zone(), method());
			const no = `GB-DEMO-${Math.floor(1e3 + Math.random() * 9e3)}`;
			const address = {
				name: String(d.get("name")),
				phone: String(d.get("phone")),
				street: String(d.get("street")),
				city: String(d.get("city")),
				state: String(d.get("state"))
			};
			const order = {
				no,
				date: (/* @__PURE__ */ new Date()).toISOString(),
				lines: ls,
				subtotal: t.sub,
				discount: t.discount,
				delivery: t.delivery,
				total: t.total,
				method: t.method.name,
				payment: form.querySelector("input[name=\"payment\"]:checked").dataset.label,
				address,
				email: String(d.get("email"))
			};
			layout.hidden = true;
			done.hidden = false;
			one("[data-order-no]", done).textContent = no;
			one("[data-order-total]", done).textContent = naira$1(t.total);
			one("[data-order-email]", done).textContent = String(d.get("email"));
			save({
				orders: [order, ...load().orders].slice(0, 10),
				cart: [],
				promo: "",
				address
			});
			one("h2", done).focus();
			root.scrollIntoView({
				block: "start",
				behavior: "instant"
			});
		});
		document.addEventListener("store:change", draw);
		steps.forEach((s, i) => {
			s.hidden = i !== 0;
		});
		draw();
	}
	// src/scripts/account.ts
	const date = (iso) => new Date(iso).toLocaleDateString("en-NG", {
		day: "numeric",
		month: "long",
		year: "numeric"
	});
	/**
	* The demo account. "Signing in" only saves a name and email in this browser, so the page can show how
	* orders, a wishlist and saved addresses would look. No account exists anywhere.
	*/
	function initAccount(root) {
		const out = one("[data-acc-out]", root);
		const inside = one("[data-acc-in]", root);
		const tabs = all("[role=\"tab\"]", root);
		const panels = all("[role=\"tabpanel\"]", root);
		const pick = (i, focus = false) => {
			tabs.forEach((t, j) => {
				t.setAttribute("aria-selected", String(i === j));
				t.tabIndex = i === j ? 0 : -1;
			});
			panels.forEach((p, j) => {
				p.hidden = i !== j;
			});
			if (focus) tabs[i].focus();
		};
		tabs.forEach((t, i) => {
			t.addEventListener("click", () => pick(i));
			t.addEventListener("keydown", (e) => {
				const k = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
				if (e.key === "Home") pick(0, true);
				if (e.key === "End") pick(tabs.length - 1, true);
				if (k) {
					e.preventDefault();
					pick((i + k + tabs.length) % tabs.length, true);
				}
			});
		});
		const draw = () => {
			if (!root.isConnected) return;
			const d = load();
			out.hidden = !!d.profile;
			inside.hidden = !d.profile;
			if (!d.profile) return;
			one("[data-acc-name]", root).textContent = d.profile.name.split(" ")[0];
			one("[data-acc-since]", root).textContent = date(d.profile.since);
			one("[data-acc-stats]", root).textContent = `${d.orders.length} demo ${d.orders.length === 1 ? "order" : "orders"} · ${d.wish.length} ${d.wish.length === 1 ? "favourite" : "favourites"}`;
			const ol = one("[data-orders]", root);
			one("[data-orders-empty]", root).hidden = d.orders.length > 0;
			ol.replaceChildren(...d.orders.map((o) => {
				const li = document.createElement("li");
				li.className = "order";
				li.innerHTML = "<div class=\"order-head\"><h3></h3><p class=\"order-date\"></p><span class=\"badge light\">Processing (demo)</span></div><ol class=\"track\" aria-label=\"Order progress (sample)\"><li class=\"on\">Placed</li><li>Packed by hand</li><li>On its way</li><li>Delivered</li></ol><ul class=\"order-lines\"></ul><p class=\"order-total\"></p>";
				one("h3", li).textContent = `Order ${o.no}`;
				one(".order-date", li).textContent = `${date(o.date)} · ${o.method}`;
				one(".order-lines", li).replaceChildren(...o.lines.filter((l) => item(l.id)).map((l) => lineRow(l, false)));
				one(".order-total", li).textContent = `Total ${naira$1(o.total)} · ${o.payment} · nothing was charged`;
				return li;
			}));
			const wl = one("[data-wishlist]", root);
			one("[data-wish-empty]", root).hidden = d.wish.length > 0;
			wl.replaceChildren(...d.wish.filter(item).map((id) => {
				const li = document.createElement("li");
				li.className = "wish";
				const p = document.createElement("p");
				p.append(link(id));
				const price = document.createElement("p");
				price.className = "muted";
				price.textContent = `${item(id).sizes.length > 1 ? "From " : ""}${naira$1(item(id).price)} (sample price)`;
				const rm = document.createElement("button");
				rm.type = "button";
				rm.className = "text-btn";
				rm.textContent = "Remove";
				rm.setAttribute("aria-label", `Remove ${item(id).name} from favourites`);
				rm.addEventListener("click", () => toggleWish(id));
				li.append(thumb(id), p, price, rm);
				return li;
			}));
			const a = d.address;
			one("[data-address]", root).textContent = a ? `${a.name}\n${a.street}\n${a.city}, ${a.state}\n${a.phone}` : "No address saved yet. The checkout saves the one you use, in this browser only.";
			const det = one("[data-details]", root);
			det.elements.namedItem("name").value = d.profile.name;
			det.elements.namedItem("email").value = d.profile.email;
		};
		const signIn = (form) => form.addEventListener("submit", (e) => {
			e.preventDefault();
			const name = form.elements.namedItem("name")?.value.trim() || "Demo shopper";
			const email = form.elements.namedItem("email").value.trim();
			const errs = {};
			if (!emailOk(email)) errs.email = "Enter an email address. A made-up one, such as demo@example.com, is best.";
			if (form.elements.namedItem("name") && !name) errs.name = "Enter a name.";
			if (!showErrors(form, errs)) return;
			save({ profile: {
				name,
				email,
				since: (/* @__PURE__ */ new Date()).toISOString()
			} });
			pick(0);
			one("[data-acc-in] h2", root).focus();
		});
		all("[data-sign]", root).forEach(signIn);
		one("[data-details]", root).addEventListener("submit", (e) => {
			e.preventDefault();
			const f = e.currentTarget;
			const name = f.elements.namedItem("name").value.trim();
			const email = f.elements.namedItem("email").value.trim();
			if (!showErrors(f, {
				...name ? {} : { name: "Enter a name." },
				...emailOk(email) ? {} : { email: "Enter an email address." }
			})) return;
			save({ profile: {
				...load().profile,
				name,
				email
			} });
			one("[data-details-ok]", f).textContent = "Saved in this browser only.";
		});
		one("[data-signout]", root).addEventListener("click", () => {
			save({ profile: null });
			one("[data-acc-out] h2", root).focus();
		});
		one("[data-clear]", root).addEventListener("click", () => {
			clearAll();
			one("[data-acc-out] h2", root).focus();
		});
		all("h2", root).forEach((h) => h.setAttribute("tabindex", "-1"));
		document.addEventListener("store:change", draw);
		pick(0);
		draw();
	}
	// src/scripts/guide.ts
	/** Morning and evening switch for the home-page routine. */
	function initRoutine(root) {
		const btns = all("[data-time]", root);
		btns.forEach((b) => b.addEventListener("click", () => {
			btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
			const pm = b.dataset.time === "pm";
			all("[data-am]", root).forEach((el) => {
				el.hidden = pm;
			});
			all("[data-pm]", root).forEach((el) => {
				el.hidden = !pm;
			});
			root.classList.toggle("is-pm", pm);
		}));
	}
	const SLOTS = {
		face: {
			"2": [["Cleansers"], ["Moisturisers"]],
			"4": [
				["Cleansers"],
				["Toners and mists"],
				["Serums and oils"],
				["Moisturisers"]
			]
		},
		body: {
			"2": [["Body wash and soap"], [
				"Body butters",
				"Lotions and hand care",
				"Body oils"
			]],
			"4": [
				["Body wash and soap"],
				["Scrubs"],
				[
					"Body butters",
					"Lotions and hand care",
					"Body oils"
				],
				["Lip care"]
			]
		},
		hair: {
			"2": [["Hair care"], ["Hair care"]],
			"4": [
				["Hair care"],
				["Hair care"],
				["Hair care"]
			]
		}
	};
	const NAMES = {
		dry: "comfort and softness",
		oily: "a fresh, light feel",
		sensitive: "gentle, simple care",
		dull: "a fresh, dewy look",
		everyday: "easy everyday care"
	};
	const AREAS = {
		face: "face",
		body: "body and lips",
		hair: "hair and scalp"
	};
	/**
	* The skin guide quiz. Simple sample rules pick one product per routine step, preferring ones made for
	* the chosen skin feel. Nothing is stored or sent, and it is not a skin assessment.
	*/
	function initQuiz(form) {
		const out = one("[data-quiz-out]");
		const err = one("[data-quiz-err]", form);
		const picks = all("[data-pick]", out);
		const shop = one("[data-quiz-shop]", out);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const d = new FormData(form);
			const feel = d.get("feel"), area = d.get("area"), steps = d.get("steps");
			const missing = [
				feel,
				area,
				steps
			].findIndex((x) => !x);
			if (missing >= 0) {
				err.textContent = `Answer question ${missing + 1} to see your routine.`;
				form.querySelectorAll("fieldset")[missing].querySelector("input").focus();
				return;
			}
			err.textContent = "";
			const used = /* @__PURE__ */ new Set();
			const chosen = SLOTS[area][steps].map((types) => {
				const fits = picks.filter((p) => p.dataset.cat === area && types.includes(p.dataset.type) && !used.has(p.dataset.pick));
				const best = fits.find((p) => p.dataset.concerns.split("|").includes(feel)) ?? fits[0];
				if (best) used.add(best.dataset.pick);
				return best;
			}).filter((x) => !!x);
			picks.forEach((p) => {
				p.hidden = !chosen.includes(p);
			});
			const list = one("[data-quiz-picks]", out);
			chosen.forEach((p) => list.append(p));
			one("[data-quiz-title]", out).textContent = `${chosen.length} steps for ${NAMES[feel]}`;
			one("[data-quiz-line]", out).textContent = `For your ${AREAS[area]}, in the order you would use them.`;
			const q = `category=${area}&concern=${feel}`;
			const base = shop.getAttribute("href").split("?")[0];
			if (base.startsWith("#")) shop.dataset.query = q;
			else shop.setAttribute("href", `${base}?${q}`);
			form.hidden = true;
			out.hidden = false;
			out.focus();
		});
		form.addEventListener("reset", () => {
			err.textContent = "";
		});
		one("[data-quiz-again]", out).addEventListener("click", () => {
			out.hidden = true;
			form.hidden = false;
			form.querySelector("input").focus();
		});
	}
	// src/scripts/page.ts
	/** Everything inside <main>. Runs on each page load (and on each page swap in the packed preview). */
	function initPage() {
		const main = one("#main");
		initMotion(main);
		initRails(main);
		initDrift(main);
		syncWish();
		const run = (sel, fn) => {
			const el = main.querySelector(sel);
			if (el) fn(el);
		};
		run("[data-shop]", initShop);
		run("[data-pdp]", initProduct);
		run("[data-cart-page]", initCart);
		run("[data-checkout]", initCheckout);
		run("[data-account]", initAccount);
		run("[data-routine]", initRoutine);
		run("[data-quiz]", (f) => initQuiz(f));
		run("[data-contact]", (form) => {
			const f = form;
			f.addEventListener("submit", (e) => {
				e.preventDefault();
				const v = (n) => f.elements.namedItem(n).value.trim();
				const errs = {};
				if (!v("name")) errs.name = "Enter a name. A made-up one is fine.";
				if (!emailOk(v("email"))) errs.email = "Enter an email address, such as name@example.com.";
				if (!v("topic")) errs.topic = "Choose what your message is about.";
				if (v("message").length < 10) errs.message = "Write a short message (10 characters or more).";
				if (!showErrors(f, errs)) return;
				f.hidden = true;
				const ok = one("[data-contact-ok]", main);
				ok.hidden = false;
				ok.querySelector("h3").focus();
			});
		});
		run("[data-news-band]", (form) => {
			const f = form;
			f.addEventListener("submit", (e) => {
				e.preventDefault();
				const ok = showErrors(f, emailOk(f.elements.namedItem("email").value.trim()) ? {} : { email: "Enter an email address, such as name@example.com." });
				one("[data-news-ok]", f).textContent = ok ? "You are on the (pretend) list. Nothing was sent or saved." : "";
				if (ok) f.reset();
			});
		});
	}
	// src/scripts/assistant.ts
	const START = [
		"What do you have for dry skin?",
		"Build me a simple routine",
		"How much is delivery?",
		"Is Glow Botanics real?"
	];
	const naira = (n) => `₦${n.toLocaleString("en-NG")}`;
	const list = (xs) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
	const clean = (s) => ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9₦,.?/\s-]/g, " ").replace(/\s+/g, " ")} `;
	const has = (q, re) => re.test(q);
	const TYPES = [
		[/\b(cleansers?|face wash|wash my face|cleansing balm)\b/, "Cleansers"],
		[/\b(toners?|mists?)\b/, "Toners and mists"],
		[/\b(serums?|face oils?|facial oils?)\b/, "Serums and oils"],
		[/\b(moisturi[sz]ers?|face creams?|gel cream|water gel)\b/, "Moisturisers"],
		[/\b(masks?)\b/, "Masks"],
		[/\b(eye)\b/, "Eye care"],
		[/\b(body butters?|whipped)\b/, "Body butters"],
		[/\b(body oils?)\b/, "Body oils"],
		[/\b(soaps?|body wash|shower gel)\b/, "Body wash and soap"],
		[/\b(scrubs?|exfoliat\w*)\b/, "Scrubs"],
		[/\b(lotions?|hand creams?)\b/, "Lotions and hand care"],
		[/\b(lips?|lip balms?|lip butter)\b/, "Lip care"],
		[/\b(hair|scalp|curls?|braids?|shampoo|locs|twists?)\b/, "Hair care"],
		[/\b(bundles?|sets?|kits?|minis?|gift sets?)\b/, "Bundles"]
	];
	const NEEDS = [
		[
			/\b(dry|tight|flaky|ashy|harmattan|thirsty|rough)\b/,
			"dry",
			"dry, tight-feeling skin"
		],
		[
			/\b(oily|shiny|greasy|combination|humid)\b/,
			"oily",
			"oily and combination skin"
		],
		[
			/\b(sensitive|gentle|reacts?|fragrance.free|unscented|easily upset)\b/,
			"sensitive",
			"skin that reacts easily"
		],
		[
			/\b(dull|tired|glowy|radian\w*|dewy|fresh)\b/,
			"dull",
			"a fresh, dewy look"
		]
	];
	const INGS = [
		[
			/\b(shea|ori|kade)\b/,
			"shea",
			"shea butter"
		],
		[
			/\b(hibiscus|zobo|roselle)\b/,
			"hibiscus",
			"hibiscus"
		],
		[
			/\b(moringa|zogale)\b/,
			"moringa",
			"moringa"
		],
		[
			/\b(black soap|ose dudu|dudu osun|african soap)\b/,
			"black-soap",
			"black soap"
		]
	];
	const MEDICAL = /\b(acne|eczema|psoriasis|rash(es)?|infection|cure|heal|treat(ment)?|dark spots?|hyperpigmentation|melasma|scars?|bleach(ing)?|lighten(ing)?|whiten(ing)?|allerg\w*|rosacea|dermatitis|wounds?|burns?|pregnan\w*|breastfeeding|prescription|steroids?|fungal|keloids?|boils?)\b/;
	function answer(raw, ctx, memory) {
		const q = clean(raw);
		const words = q.trim().split(" ").length;
		const reply = (text, more = {}) => ({
			text,
			next: START,
			...more,
			memory: {
				...memory,
				...more.memory
			}
		});
		const items = ctx.items;
		const named = items.find((p) => q.includes(` ${clean(p.name).trim()}`)) ?? items.find((p) => {
			const key = clean(p.name).trim().split(" ").filter((w) => w.length > 3 && ![
				"shea",
				"hibiscus",
				"moringa",
				"black",
				"soap",
				"face",
				"body",
				"cream",
				"with",
				"daily"
			].includes(w));
			return key.length > 0 && key.every((w) => q.includes(` ${w}`));
		});
		const it = items.find((p) => p.id === (memory.piece ?? ctx.here));
		const piece = named ?? (has(q, /\b(it|this|that|this one|that one|this product|the product)\b/) ? it : void 0);
		const type = TYPES.find(([re]) => re.test(q))?.[1];
		const need = NEEDS.find(([re]) => re.test(q));
		const ing = INGS.find(([re]) => re.test(q));
		const area = has(q, /\b(face|facial)\b/) ? "face" : has(q, /\b(body|legs?|arms?|elbows?|knees?|hands?|feet)\b/) ? "body" : void 0;
		const men = has(q, /\b(men|mens|man|male|him|husband|boyfriend|beard|shav\w*)\b/);
		if (has(q, MEDICAL)) return reply("I cannot help with skin conditions or give medical advice, and no product here treats, cures or lightens skin. For acne, eczema, dark spots or any skin concern that worries you, please see a dermatologist or doctor. I am happy to describe how our sample products feel and what is in them.", {
			links: [{ key: "faq" }, {
				key: "need:sensitive",
				label: "Gentle, fragrance-free options"
			}],
			next: ["What is in the moringa calm cream?", "How do I patch test?"]
		});
		if (has(q, /\b(patch test|patch-test|test (it|a product) first|reaction)\b/)) return reply("To patch test, apply a little behind your ear or inside your elbow once a day for 48 hours. If you notice redness, itching or stinging, do not use it. This is general guidance, not medical advice.", {
			links: [{ key: "glossary" }],
			next: ["Show me gentle products", "Build me a simple routine"]
		});
		if (has(q, /^ (hi|hello|hey|good (morning|afternoon|evening)|e ku|bawo|how far|sannu|kedu)\b/) && words < 5) return reply("Hello, welcome to Glow Botanics. I can suggest products for your routine, explain our ingredients, or help with delivery and returns.");
		if (has(q, /\b(thanks?|thank you|e se|cheers|great|perfect|ok(ay)?|cool|nice)\b/) && words < 5) return reply("You are welcome. Ask me anything else about the store.");
		if (has(q, /\b(are you (an? )?(ai|bot|robot|human|real person|chatgpt|claude)|what are you|who are you)\b/)) return reply("I am a scripted demo assistant. I answer from the sample content on this site, and nothing you type leaves your browser. A live store could connect a real AI service here, with its own privacy notice.", { next: ["What can you help with?", "Is Glow Botanics real?"] });
		if (has(q, /\b(real|legit|genuine|registered|nafdac|scam|fake|fictional|demo|exist)\b/) && !piece) return reply("No. Glow Botanics is a fictional brand in a demo concept by Em & A Studios. Every product, price, ingredient list, review and claim is a placeholder, and nothing can be bought here.", {
			links: [{ key: "about" }],
			next: ["Can I place an order?", "Who made this site?"]
		});
		if (has(q, /\b(who (made|built|designed) (this|the) (site|website|store)|em (and|&)? ?a|template)\b/)) return reply("This store is a demo concept by Em & A Studios. It shows how a skincare brand’s online store could look and work, with sample products throughout.");
		if (has(q, /\b(what can you|help with|what do you know|options|menu)\b/)) return reply("I can suggest products by skin feel, ingredient, type or budget, explain how to use them, build a simple routine, and answer questions about delivery, returns and the demo checkout.");
		if (has(q, /\b(track|where is my order|order status|my orders?|delivered yet)\b/)) return reply(ctx.orders ? `You have ${ctx.orders} demo ${ctx.orders === 1 ? "order" : "orders"} in this browser. The Account page shows each one with a sample progress tracker. Nothing was really ordered.` : "There are no demo orders in this browser yet. After a demo checkout, your order appears on the Account page with a sample tracker.", {
			links: [{ key: "account" }],
			next: ["Can I place an order?", "How much is delivery?"]
		});
		if (has(q, /\b(promo|discount|coupon|code|voucher|offer|sale)\b/)) return reply(`Try the sample codes ${Object.keys(promos).join(" or ")} in the cart for 10% or 15% off the demo total. Bundles are already priced below their products bought separately.`, { links: [{ key: "cart" }, { key: "cat:bundles" }] });
		if (has(q, /\b(pay(ment)?s?|card|transfer|paystack|flutterwave|pay on delivery|cash|checkout|place an? order|buy|purchase|order)\b/)) return reply("This is a demo store, so you cannot buy anything. The checkout shows the full journey, including demo payment choices, but never asks for card details, charges anything or sends your order anywhere.", {
			links: [{ key: "checkout" }, { key: "cart" }],
			next: ["How much is delivery?", "What is your returns policy?"]
		});
		if (has(q, /\b(account|sign ?in|log ?in|register|sign ?up|password|wishlist|favourites?|saved)\b/)) return reply("The Account page has a demo sign-in. It only saves a name and email in this browser, so you can see orders, favourites and addresses. No real account is created.", {
			links: [{ key: "account" }],
			next: ["Where is my order?", "What is new?"]
		});
		if (has(q, /\b(cart|basket)\b/)) return reply(ctx.cartCount ? `Your demo cart has ${ctx.cartCount} ${ctx.cartCount === 1 ? "item" : "items"}. It is kept in this browser only.` : "Your demo cart is empty. Press Add to cart on any product to try it.", { links: [{ key: "cart" }, { key: "shop" }] });
		if (has(q, /\b(deliver(y|ies)?|ship(ping)?|courier|how long|arrive|abuja|lagos|ibadan|port harcourt|kano|enugu|kaduna|states?|nationwide|pick ?up|collect)\b/)) {
			const z = zones.find((x) => q.includes(` ${x.id} `) || q.includes(` ${x.name.toLowerCase().split(" ")[0]} `)) ?? (has(q, /\b(kano|kaduna|jos|sokoto|maiduguri)\b/) ? zones[4] : has(q, /\b(port harcourt|enugu|benin|calabar|uyo|owerri|asaba)\b/) ? zones[3] : has(q, /\b(ibadan|abeokuta|akure|osogbo)\b/) ? zones[1] : void 0);
			return reply(`${z ? `Sample delivery to ${z.name}: ${naira(z.fee)}, ${z.days}.` : `Sample delivery starts at ${naira(2500)} in Lagos and goes up to ${naira(5e3)} for northern states, in 1–6 working days.`} Standard delivery is free over ${naira(freeOver)}, express is available, and you can pick up free from the Yaba studio. All placeholder figures.`, {
				links: [{ key: "delivery" }],
				next: ["What is your returns policy?", "Build me a simple routine"]
			});
		}
		if (has(q, /\b(returns?|refunds?|exchanges?|send (it )?back|damaged|broken|leak(ing|ed)?)\b/)) return reply("The sample policy: return unopened products within 14 days. Opened products cannot be returned unless they arrived damaged or leaking, in which case we send a replacement. Refunds take 5–10 working days.", {
			links: [{ key: "returns" }],
			next: ["How much is delivery?", "Show me bundles"]
		});
		if (has(q, /\b(store|storage|melt(ed|ing)?|heat|fridge|grainy|expire|expiry|shelf life)\b/)) return reply("Keep butters and oils out of direct sun with the lid closed. Shea can soften in heat and firm up when cool, which is normal. Each sample label would show a batch number and a use-within date.", { links: [{ key: "faq" }] });
		if (has(q, /\b(routine|regimen|steps?|order|layer(ing)?|start(ing)? (out|with)|beginner|where (do|should) i start)\b/)) {
			const two = has(q, /\b(simple|quick|easy|minimal|two|2|basic|beginner)\b/);
			const n = need?.[1];
			const pickFor = (t) => items.find((p) => p.type === t && p.category !== "bundles" && (!n || p.concerns.includes(n))) ?? items.find((p) => p.type === t);
			const steps = (two ? ["Cleansers", "Moisturisers"] : [
				"Cleansers",
				"Toners and mists",
				"Serums and oils",
				"Moisturisers"
			]).map(pickFor);
			return reply(`${two ? "A two-step" : "A four-step"} face routine${need ? ` for ${need[2]}` : ""}: ${list(steps.map((p, i) => `${i + 1}. ${p.name} (${naira(p.price)})`))}. In the morning, finish with sunscreen. The skin guide quiz can tailor this further.`, {
				links: [
					{ key: `p:${steps[0].id}` },
					{ key: "quiz" },
					{
						key: "p:daily-glow-routine",
						label: "The routine as a bundle"
					}
				],
				memory: { piece: steps[0].id },
				next: [
					"How do I patch test?",
					"What about my body?",
					"How much is delivery?"
				]
			});
		}
		if (ing && !piece && !type && !need && has(q, /\b(what is|what are|tell me about|about|where|source|from|made|why)\b/)) return reply(`${{
			shea: "Shea butter comes from the nuts of the shea tree, gathered and processed by hand. In our sample story it comes from women-led cooperatives in northern Nigeria.",
			hibiscus: "We use dried roselle hibiscus, the same flowers as zobo, steeped into a rosy infusion for toners, mists and masks.",
			moringa: "Moringa seeds are cold-pressed for a light, silky oil, and the leaves are dried for extracts (sample sourcing).",
			"black-soap": "Black soap (ọṣẹ dúdú) is made by cooking the ash of roasted plantain skins and cocoa pods with palm kernel oil and shea. Every batch looks a little different."
		}[ing[1]]} These are sample brand stories.`, {
			links: [{ key: `ing:${ing[1]}` }, { key: "ingredients" }],
			next: ["Show me shea products", "Build me a simple routine"]
		});
		if (piece && has(q, /\b(price|cost|how much)\b/)) return reply(`${piece.name} is ${piece.sizes.map((s) => `${naira(s.price)} for ${s.label}`).join(" or ")} (sample prices).${piece.worth ? ` Bought separately, its products would cost ${naira(piece.worth)}.` : ""}`, {
			links: [{ key: `p:${piece.id}` }],
			memory: { piece: piece.id },
			next: [
				"How do I use it?",
				"What is in it?",
				"How much is delivery?"
			]
		});
		if (piece && has(q, /\b(sizes?|ml|grams?|how big|big)\b/)) return reply(`${piece.name} comes in ${list(piece.sizes.map((s) => s.label))}.`, {
			links: [{ key: `p:${piece.id}` }],
			memory: { piece: piece.id }
		});
		if (piece && has(q, /\b(use|apply|how often|when|morning|night|evening|am|pm)\b/)) return reply(`${piece.name}: use it ${piece.when.toLowerCase()}. The product page has step-by-step directions. Patch test anything new for 48 hours first.`, {
			links: [{ key: `p:${piece.id}` }],
			memory: { piece: piece.id },
			next: ["What is in it?", "How much is it?"]
		});
		if (piece && has(q, /\b(in it|ingredients?|made of|contain|what is in|inside|fragrance|scent|smell)\b/)) return reply(piece.includes.length ? `${piece.name} includes ${list(piece.includes.map((id) => items.find((x) => x.id === id)?.name ?? id))}.` : `Key ingredients in the ${piece.name.toLowerCase()}: ${list(piece.key)}. The product page lists the full sample ingredient list.`, {
			links: [{ key: `p:${piece.id}` }],
			memory: { piece: piece.id },
			next: ["How do I use it?", "How much is it?"]
		});
		if (piece) return reply(`${piece.name}: ${piece.line} From ${naira(piece.price)} (sample price), for use ${piece.when.toLowerCase()}.`, {
			links: [{ key: `p:${piece.id}` }],
			memory: { piece: piece.id },
			next: [
				"How do I use it?",
				"What is in it?",
				"How much is delivery?"
			]
		});
		let pool = items;
		if (type) pool = pool.filter((p) => p.type === type);
		if (need) pool = pool.filter((p) => p.concerns.includes(need[1]));
		if (ing) pool = pool.filter((p) => p.ingredients.includes(ing[1]));
		if (area && !type) pool = pool.filter((p) => p.category === area);
		const budget = q.match(/(under|below|less than|max|up to|within)\s*(₦|n)?\s?(\d[\d,.]*)\s*(k)?/);
		if (budget) {
			const n = Number(budget[3].replace(/[,.]/g, "")) * (budget[4] ? 1e3 : 1);
			pool = pool.filter((p) => p.price <= n);
		}
		const gift = has(q, /\b(gift|present|birthday|christmas|valentine|mothers day)\b/);
		if (gift && !type) pool = pool.filter((p) => p.category === "bundles" || p.type === "Lip care");
		const isNew = has(q, /\b(new|latest|just in)\b/);
		const isBest = has(q, /\b(best ?sellers?|popular|best|favourites?|recommend|most loved)\b/);
		if (isNew) pool = pool.filter((p) => p.isNew);
		if (isBest) pool = pool.filter((p) => p.best);
		if (men && !type && !area) pool = pool.filter((p) => [
			"Cleansers",
			"Moisturisers",
			"Body wash and soap",
			"Lotions and hand care",
			"Serums and oils"
		].includes(p.type));
		if (type || need || ing || area || budget || gift || isNew || isBest || men || has(q, /\b(show me|looking for|suggest|shop|products?|something|anything|catalogue|need)\b/)) {
			if (!pool.length) return reply("I could not find a sample product that matches all of that. Try the shop filters, or ask me in a different way.", { links: [{ key: "shop" }, { key: "quiz" }] });
			const top = pool.slice(0, 3);
			const what = need ? `for ${need[2]}` : ing ? `made with ${ing[2]}` : isNew ? "new in" : isBest ? "among our best sellers" : gift ? "that make good gifts" : "that could suit";
			const more = need ? { key: `need:${need[1]}` } : ing ? { key: `ing:${ing[1]}` } : type === "Bundles" || gift ? { key: "cat:bundles" } : area ? { key: `cat:${area}` } : isNew ? { key: "new" } : isBest ? { key: "best" } : { key: "shop" };
			return reply(`${pool.length} sample ${pool.length === 1 ? "product" : "products"} ${what}${pool.length > 3 ? ", for example" : ""}: ${list(top.map((p) => `${p.name} (${naira(p.price)})`))}.`, {
				links: [...top.slice(0, 2).map((p) => ({ key: `p:${p.id}` })), more],
				memory: { piece: top[0].id },
				next: [
					`Tell me about the ${top[0].name.toLowerCase()}`,
					"Build me a simple routine",
					"How much is delivery?"
				]
			});
		}
		if (has(q, /\b(price|prices|cost|how much|expensive|cheap|afford\w*|naira)\b/)) return reply(`Sample prices run from ${naira(Math.min(...items.map((p) => p.price)))} for a lip balm to ${naira(Math.max(...items.map((p) => p.price)))} for the four-step routine bundle. Every price is a placeholder.`, {
			links: [{ key: "shop" }],
			next: ["Something for dry skin under ₦10,000", "Show me bundles"]
		});
		if (has(q, /\b(about|story|founder|brand|history|ethical|values|cooperatives?|sourcing|studio)\b/)) return reply("In the sample story, Glow Botanics began with a jar of whipped shea at a kitchen table in Yaba, and now mixes small batches by hand in a Lagos studio with shea from women-led cooperatives. The history and team are fictional.", {
			links: [{ key: "about" }, { key: "make" }],
			next: ["Where does your shea come from?", "What is new?"]
		});
		if (has(q, /\b(contact|email|phone|call|whatsapp|reach|speak|talk|visit|address|location|where are you)\b/)) return reply(`The contact details are placeholders: ${contact.email} and ${contact.phone}. The contact form is a demo and sends nothing.`, { links: [{ key: "contact" }] });
		if (has(q, /\b(sunscreen|spf|sun)\b/)) return reply("This sample store does not sell sunscreen, but a broad-spectrum sunscreen belongs at the end of every morning routine, on every skin tone.", { links: [{ key: "routine" }] });
		return reply("I am not sure about that one. Try asking for a skin feel (dry, oily, sensitive), an ingredient, a product type or a budget, or about delivery and returns.", { links: [{ key: "shop" }, { key: "quiz" }] });
	}
	// src/scripts/chat.ts
	const KEY = "glow-botanics-demo-chat";
	const fresh = () => ({
		open: false,
		next: START,
		memory: {},
		lines: [{ text: "Hello, welcome to Glow Botanics. I can suggest products for your routine, explain our ingredients, or answer questions about delivery and returns. What are you looking for?" }]
	});
	/** Chat panel, on every page. The conversation is kept in this browser tab only. */
	function initChat() {
		const root = one("[data-chat]");
		const get = (name) => one(`[data-chat-${name}]`, root);
		const panel = get("panel");
		const opener = get("open");
		const log = get("log");
		const quick = get("quick");
		const form = get("form");
		const input = one("input", form);
		const parts = get("parts").content;
		let wait = 0;
		let state = fresh();
		try {
			state = {
				...state,
				...JSON.parse(sessionStorage.getItem(KEY) || "{}")
			};
		} catch {}
		const save = () => {
			try {
				sessionStorage.setItem(KEY, JSON.stringify({
					...state,
					lines: state.lines.slice(-30)
				}));
			} catch {}
		};
		const end = () => {
			log.scrollTop = log.scrollHeight;
		};
		const leave = (a) => {
			a.addEventListener("click", () => {
				if (innerWidth < 900 || /checkout|cart|account/.test(a.getAttribute("href"))) toggle(false, false);
			});
			return a;
		};
		const link = ({ key, label }) => {
			const a = parts.querySelector(`[data-link="${key}"]`)?.cloneNode(true);
			if (a && label) a.textContent = label;
			return a && leave(a);
		};
		const draw = (line) => {
			const div = Object.assign(document.createElement("div"), { className: line.me ? "msg me" : "msg" });
			const p = document.createElement("p");
			p.append(Object.assign(document.createElement("span"), {
				className: "sr",
				textContent: line.me ? "You: " : "Assistant: "
			}), line.text);
			div.append(p);
			if (line.links?.length) {
				const row = Object.assign(document.createElement("div"), { className: "msg-links" });
				row.append(...line.links.map(link).filter((a) => !!a));
				div.append(row);
			}
			log.append(div);
			return div;
		};
		const drawQuick = () => quick.replaceChildren(...state.next.slice(0, 4).map((text) => {
			const b = Object.assign(document.createElement("button"), {
				type: "button",
				textContent: text
			});
			b.addEventListener("click", () => {
				ask(text);
				(matchMedia("(pointer: coarse)").matches ? log : input).focus({ preventScroll: true });
			});
			return b;
		}));
		function toggle(open, focus = true) {
			state.open = open;
			panel.hidden = !open;
			root.classList.toggle("is-open", open);
			opener.setAttribute("aria-expanded", String(open));
			if (open) end();
			if (focus) (open ? input : opener).focus({ preventScroll: true });
			save();
		}
		function ask(text) {
			if (wait) return;
			const here = document.querySelector("main [data-pdp]")?.dataset.pdp;
			const fresh = here && here !== state.page;
			const { next, memory, ...line } = answer(text, {
				items: Object.values(catalogue()),
				cartCount: count(),
				orders: load().orders.length,
				here
			}, fresh ? { piece: here } : state.memory);
			draw({
				me: true,
				text
			});
			state = {
				...state,
				next,
				memory,
				page: here,
				lines: [
					...state.lines,
					{
						me: true,
						text
					},
					line
				]
			};
			save();
			log.classList.add("typing");
			end();
			wait = setTimeout(() => {
				wait = 0;
				log.classList.remove("typing");
				const div = draw(line);
				drawQuick();
				log.scrollTop = Math.min(log.scrollHeight, div.offsetTop - log.offsetTop - 64);
			}, calm() ? 0 : 450);
		}
		opener.addEventListener("click", () => toggle(true));
		get("close").addEventListener("click", () => toggle(false));
		get("reset").addEventListener("click", () => {
			clearTimeout(wait);
			wait = 0;
			state = {
				...fresh(),
				open: true
			};
			log.classList.remove("typing");
			log.replaceChildren();
			state.lines.forEach(draw);
			drawQuick();
			save();
			input.focus({ preventScroll: true });
		});
		document.addEventListener("keydown", (e) => {
			if (e.key !== "Escape" || !state.open || !(panel.contains(document.activeElement) || document.activeElement === document.body)) return;
			e.stopPropagation();
			toggle(false);
		}, true);
		form.addEventListener("submit", (e) => {
			e.preventDefault();
			const text = input.value.trim();
			if (!text || wait) return;
			input.value = "";
			ask(text);
		});
		state.lines.forEach(draw);
		drawQuick();
		if (state.open && innerWidth >= 900) toggle(true, false);
	}
	// ../../../../tmp/gbout/tmp/live.ts
	initShell();
	initPage();
	initChat();
})();
