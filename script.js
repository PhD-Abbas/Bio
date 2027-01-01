// ---- Language switch ----
// English is the text in index.html; Arabic is in each element's data-ar attribute.
// The page opens in English until the visitor picks Arabic.
let currentLang = "en";

function setLanguage(lang) {
    currentLang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

    document.querySelectorAll("[data-ar]").forEach(el => {
        if (el.dataset.en === undefined) el.dataset.en = el.textContent;
        el.textContent = lang === "ar" ? el.dataset.ar : el.dataset.en;
    });

    const button = document.getElementById("lang-switch");
    button.textContent = lang === "ar" ? "English" : "العربية";
    button.lang = lang === "ar" ? "en" : "ar";
    button.setAttribute("aria-label", lang === "ar" ? "Switch to English" : "التبديل إلى العربية");
}

document.getElementById("lang-switch").addEventListener("click", () => {
    const next = currentLang === "ar" ? "en" : "ar";
    setLanguage(next);
    try { localStorage.setItem("language", next); } catch (e) { /* storage blocked */ }
});

try {
    if (localStorage.getItem("language") === "ar") setLanguage("ar");
} catch (e) { /* storage blocked */ }

document.addEventListener("DOMContentLoaded", () => {
    loadPublications();
    setupRoadmap();
    pointMgdarToNewest();
});

// Points the mgDar button at the release with the highest version number
// (tags like v26977000). Other tags, such as AbsuiteV2, are ignored.
// If this fails, the button keeps the "latest release" link from index.html.
async function pointMgdarToNewest() {
    try {
        const response = await fetch("https://api.github.com/repos/AbbasTrysToCode/mgDAr/releases?per_page=100");
        if (!response.ok) return;

        let newest = null;
        for (const release of await response.json()) {
            const match = /^v(\d+)$/.exec(release.tag_name);
            const apk = release.assets.find(asset => asset.name === "mgDar.apk");
            if (!match || !apk || release.prerelease) continue;
            const number = Number(match[1]);
            if (!newest || number > newest.number) newest = { number, url: apk.browser_download_url };
        }
        if (newest) document.getElementById("social-mgdar").href = newest.url;
    } catch (error) {
        console.warn("Could not check mgDar releases:", error);
    }
}

// Draws the roadmap line down to a point 70% of the way down the screen,
// and reveals each stop when the line reaches its dot.
function setupRoadmap() {
    const roadmap = document.querySelector(".roadmap");
    if (!roadmap || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const stops = Array.from(roadmap.querySelectorAll(".stop"));
    let queued = false;

    function draw() {
        queued = false;
        const tip = window.innerHeight * 0.7;
        const box = roadmap.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (tip - box.top) / box.height));
        roadmap.style.setProperty("--progress", progress);
        stops.forEach(stop => {
            const dotY = stop.querySelector(".stop-date").getBoundingClientRect().bottom;
            stop.classList.toggle("on", dotY <= tip);
        });
    }
    function queue() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(draw);
    }

    roadmap.classList.add("animate");
    draw();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    document.getElementById("lang-switch").addEventListener("click", queue);
}

async function loadPublications() {
    const listContainer = document.getElementById("pubs-list");
    
    try {
        // Fetch publications XML database with a cache buster
        const response = await fetch("publications.xml?t=" + new Date().getTime());
        
        if (!response.ok) {
            throw new Error("لم يتم العثور على قاعدة بيانات المنشورات.");
        }
        
        const xmlText = await response.text();
        
        // Parse XML string
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "text/xml");
        
        const publications = xmlDoc.getElementsByTagName("publication");
        
        // Clear skeleton loader
        listContainer.innerHTML = "";
        
        if (publications.length === 0) {
            renderEmptyState(listContainer);
            return;
        }
        
        // Loop through publications and create elements
        Array.from(publications).forEach((pub, index) => {
            const filename = pub.getElementsByTagName("filename")[0]?.textContent || "";
            const title = pub.getElementsByTagName("title")[0]?.textContent || "منشور علمي";
            const size = pub.getElementsByTagName("size")[0]?.textContent || "";
            const date = pub.getElementsByTagName("date")[0]?.textContent || "";
            
            const pdfUrl = `pubs/${encodeURIComponent(filename)}`;
            
            const card = document.createElement("a");
            card.href = "javascript:void(0)";
            card.className = "pub-card";
            card.onclick = (e) => {
                e.preventDefault();
                openPdfModal(pdfUrl, title);
            };
            card.style.transitionDelay = `${index * 0.08}s`; // staggered domino animation delay
            
            card.innerHTML = `
                <div class="pub-info">
                    <h3 class="pub-title">${title}</h3>
                    <div class="pub-meta">
                        <span><i class="far fa-calendar-alt"></i> ${date}</span>
                        <span><i class="far fa-file-pdf"></i> ${size}</span>
                    </div>
                </div>
                <div class="pub-icon-wrapper">
                    <i class="fas fa-external-link-alt"></i>
                </div>
            `;
            
            listContainer.appendChild(card);
        });
        
        // Setup scroll animation
        setupScrollReveal();
        
    } catch (error) {
        console.error("Error loading publications:", error);
        listContainer.innerHTML = "";
        renderEmptyState(listContainer, true);
    }
}

function renderEmptyState(container, isError = false) {
    const message = isError 
        ? "عذراً، حدث خطأ أثناء تحميل المنشورات العلمية." 
        : "لا توجد منشورات علمية حالياً. سيتم إضافتها قريباً.";
    const messageEn = isError
        ? "Sorry, the publications could not be loaded."
        : "No publications yet. They will be added soon.";
    const icon = isError ? "fa-exclamation-triangle" : "fa-folder-open";
    
    container.innerHTML = `
        <div class="empty-state">
            <i class="fas ${icon}"></i>
            <p data-ar="${message}">${messageEn}</p>
        </div>
    `;
    setLanguage(currentLang);
}

function setupScrollReveal() {
    const cards = document.querySelectorAll(".pub-card");
    
    const observerOptions = {
        root: null, // viewport
        rootMargin: "0px 0px -50px 0px", // triggers slightly before scrolling fully into view
        threshold: 0.1 // 10% of card visible
    };
    
    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("reveal");
                // Stop observing once animated in
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    
    cards.forEach(card => {
        observer.observe(card);
    });
}

// Modal Functions
function openPdfModal(url, title) {
    const modal = document.getElementById("pdf-modal");
    const viewer = document.getElementById("pdf-viewer");
    const downloadBtn = document.getElementById("pdf-download-btn");
    const modalTitle = document.getElementById("modal-title");
    
    modalTitle.textContent = title;
    
    // Check if user is on mobile
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    if (isMobile) {
        // Construct full absolute URL for Google Docs Viewer
        const baseUrl = window.location.href.split('?')[0].replace(/index\.html$/, '').replace(/\/$/, '');
        const fullUrl = baseUrl + '/' + url;
        viewer.src = "https://docs.google.com/viewer?url=" + encodeURIComponent(fullUrl) + "&embedded=true";
    } else {
        viewer.src = url + "#view=FitH";
    }
    
    downloadBtn.href = url;
    // Set the download attribute so the user can download the file
    downloadBtn.setAttribute("download", title + ".pdf");
    
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
}

// Setup modal close handlers once DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
    const modal = document.getElementById("pdf-modal");
    const closeBtn = document.getElementById("close-modal");
    
    if(closeBtn) {
        closeBtn.onclick = () => {
            modal.classList.remove("active");
            document.getElementById("pdf-viewer").src = "";
            document.body.style.overflow = "auto";
        };
    }
    
    window.onclick = (e) => {
        if (e.target === modal) {
            modal.classList.remove("active");
            document.getElementById("pdf-viewer").src = "";
            document.body.style.overflow = "auto";
        }
    };
});
