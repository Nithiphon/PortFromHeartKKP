let portfolios = [];
let searchTimeout;

// ========================================
// PORTFOLIO SHOWCASE CAROUSEL VARIABLES
// ========================================
let currentSlideIndex = 1;
let autoSlideInterval;

// ฟังก์ชันตรวจสอบความถูกต้องของข้อมูล
function validatePortfolioData(data) {
  const errors = [];
  
  // ตรวจสอบชื่อ
  if (!data.fullName || data.fullName.trim().length < 2) {
    errors.push('ชื่อ-นามสกุลต้องมีอย่างน้อย 2 ตัวอักษร');
  }
  
  // ตรวจสอบชื่อเล่น
  if (!data.nickname || data.nickname.trim().length < 1) {
    errors.push('กรุณากรอกชื่อเล่น');
  }
  
  // ตรวจสอบปีที่จบการศึกษา
  const currentYear = new Date().getFullYear() + 1000; // พ.ศ.
  if (!data.graduationYear || data.graduationYear < 2000 || data.graduationYear > currentYear) {
    errors.push(`ปีที่จบการศึกษาต้องอยู่ระหว่าง 2000 - ${currentYear}`);
  }
  
  // ตรวจสอบคณะ
  if (!data.Kananame || data.Kananame.trim().length < 1) {
    errors.push('กรุณาเลือกคณะ');
  }
  
  // ตรวจสอบสาขา
  if (!data.Sakaname || data.Sakaname.trim().length < 2) {
    errors.push('สาขาต้องมีอย่างน้อย 2 ตัวอักษร');
  }
  
  // ตรวจสอบมหาวิทยาลัย
  if (!data.university || data.university.trim().length < 5) {
    errors.push('ชื่อมหาวิทยาลัยต้องมีอย่างน้อย 5 ตัวอักษร');
  }
  
  // ตรวจสอบ URL
  if (!data.portfolioLink || !isValidUrl(data.portfolioLink)) {
    errors.push('กรุณากรอก URL ที่ถูกต้อง');
  }
  
  return errors;
}

// ฟังก์ชันตรวจสอบ URL
function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

// ฟังก์ชันตรวจสอบขนาดไฟล์รูปภาพ
function validateImageFile(file) {
  const maxSize = 5 * 1024 * 1024; // 5MB
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  
  if (file && file.size > 0) {
    if (file.size > maxSize) {
      return 'ขนาดไฟล์ต้องไม่เกิน 5MB';
    }
    if (!allowedTypes.includes(file.type)) {
      return 'รองรับเฉพาะไฟล์รูปภาพ (JPEG, PNG, GIF, WebP)';
    }
  }
  return null;
}

// ฟังก์ชันบีบอัดรูปภาพ
function compressImage(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = function() {
      // คำนวณขนาดใหม่
      let { width, height } = img;
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      
      // ตั้งค่าขนาด canvas
      canvas.width = width;
      canvas.height = height;
      
      // วาดรูปภาพลงบน canvas
      ctx.drawImage(img, 0, 0, width, height);
      
      // แปลงเป็น base64 ด้วยคุณภาพที่กำหนด
      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      
      // ตรวจสอบขนาดหลังบีบอัด
      const compressedSize = Math.ceil((compressedDataUrl.length * 3) / 4);
      console.log(`Original size: ${file.size} bytes, Compressed size: ${compressedSize} bytes`);
      
      // ถ้าขนาดยังใหญ่เกินไป ลองบีบอัดเพิ่ม
      if (compressedSize > 800000) { // 800KB
        compressImage(file, maxWidth * 0.8, quality * 0.8).then(resolve).catch(reject);
      } else {
        resolve(compressedDataUrl);
      }
    };
    
    img.onerror = reject;
    
    // อ่านไฟล์รูปภาพ
    const reader = new FileReader();
    reader.onload = function(e) {
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// โหลดข้อมูลแบบ Real-time โดยใช้ onSnapshot (ดึงทุกครั้งที่ข้อมูลเปลี่ยน)
function initializeFirestore() {
  if (window.db) {
    console.log('Firebase initialized successfully');
    
    // ทดสอบการเชื่อมต่อ
    window.db.collection("portfolios").get().then(() => {
      console.log('Firestore connection successful');
      
      // เริ่มต้น real-time listener
      window.db.collection("portfolios").onSnapshot(snapshot => {
          portfolios = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          console.log('Data loaded:', portfolios.length, 'portfolios');
          renderPortfolios();
      }, error => {
          console.error("เกิดข้อผิดพลาดในการโหลดข้อมูล:", error);
          showToast('เกิดข้อผิดพลาดในการโหลดข้อมูล: ' + error.message, 'error');
      });
      
    }).catch(error => {
      console.error('Firestore connection failed:', error);
      showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้: ' + error.message, 'error');
    });
    
  } else {
    console.error('Firebase not initialized');
    showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'error');
  }
}

// รอให้ DOM โหลดเสร็จก่อนเริ่มต้น Firebase
document.addEventListener('DOMContentLoaded', function() {
  // รอสักครู่ให้ Firebase โหลดเสร็จ
  setTimeout(initializeFirestore, 1000);
  
  // เริ่มต้น carousel
  setTimeout(initCarousel, 500);
});

// เพิ่ม Event Listener สำหรับช่องค้นหา
const searchInput = document.getElementById('searchInput');
if (searchInput) {
  searchInput.addEventListener('input', function(e) {
    const searchContainer = document.querySelector('.search-container');
    const searchQuery = e.target.value.toLowerCase();
    
    // ยกเลิก timeout เก่า
    clearTimeout(searchTimeout);
    
    // เพิ่ม class searching เพื่อแสดง loading
    if (searchContainer) {
      searchContainer.classList.add('searching');
    }
    
    // ตั้ง timeout ใหม่
    searchTimeout = setTimeout(() => {
        const filteredPortfolios = portfolios.filter(portfolio => 
            portfolio.Kananame.toLowerCase().includes(searchQuery)
        );
        
        renderPortfolios(filteredPortfolios);
        
        // หลังจากแสดงผลแล้ว รอสักครู่แล้วค่อยเอา class searching ออก
        setTimeout(() => {
            searchContainer.classList.remove('searching');
            
            // เพิ่ม animation ให้กับผลลัพธ์
            const portfolioGrid = document.getElementById('portfolioGrid');
            portfolioGrid.classList.add('search-results-refresh');
            
            // ลบ class animation หลังจากเล่นจบ
            setTimeout(() => {
                portfolioGrid.classList.remove('search-results-refresh');
            }, 500);
        }, 500);
    }, 500); // รอ 500ms ก่อนค้นหา
  });
}

function openModal() {
  document.getElementById('portfolioModal').style.display = 'block';
}

function closeModal() {
  document.getElementById('portfolioModal').style.display = 'none';
  document.getElementById('portfolioForm').reset();
}

// ปิด modal เมื่อคลิกข้างนอก
window.onclick = function(event) {
  const modal = document.getElementById('portfolioModal');
  if (event.target === modal) {
    closeModal();
  }
};

// ฟอร์ม add portfolio
document.getElementById('portfolioForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const formData = new FormData(this);
  const file = formData.get("coverprom");

  // ตรวจสอบไฟล์รูปภาพ
  const imageError = validateImageFile(file);
  if (imageError) {
    showToast(imageError, 'error');
    return;
  }

  // สร้างข้อมูลนักเรียน
  const studentData = {
    fullName: formData.get('fullName').trim(),
    nickname: formData.get('nickname').trim(),
    graduationYear: parseInt(formData.get('graduationYear')),
    coverprom: null,
    Kananame: formData.get("Kananame"),
    Sakaname: formData.get("Sakaname").trim(),
    university: formData.get('university').trim(),
    portfolioLink: formData.get('portfolioLink').trim(),
    createdAt: new Date().toLocaleDateString('th-TH')
  };

  // ตรวจสอบความถูกต้องของข้อมูล
  const validationErrors = validatePortfolioData(studentData);
  if (validationErrors.length > 0) {
    showToast(validationErrors.join('\n'), 'error');
    return;
  }

  // แสดง loading
  const submitBtn = this.querySelector('.submit-btn');
  const originalText = submitBtn.textContent;
  submitBtn.textContent = 'กำลังบันทึก...';
  submitBtn.disabled = true;

  const saveStudent = (coverprom) => {
    studentData.coverprom = coverprom;
    
    if (window.db) {
      console.log('Attempting to save data:', studentData);
      
      window.db.collection("portfolios").add(studentData).then((docRef) => {
        console.log('Document written with ID:', docRef.id);
        closeModal();
        showToast('✅ เพิ่มข้อมูลสำเร็จแล้ว!');
      }).catch(err => {
        console.error("เกิดข้อผิดพลาดในการบันทึกข้อมูล:", err);
        let errorMessage = 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
        
        // แสดงข้อความ error ที่เฉพาะเจาะจงมากขึ้น
        if (err.code === 'permission-denied') {
          errorMessage = 'ไม่มีสิทธิ์ในการบันทึกข้อมูล กรุณาตรวจสอบการตั้งค่าความปลอดภัย';
        } else if (err.code === 'unavailable') {
          errorMessage = 'ฐานข้อมูลไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง';
        } else if (err.message.includes('longer than 1048487 bytes')) {
          errorMessage = 'รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปภาพที่มีขนาดเล็กกว่า';
        } else if (err.message) {
          errorMessage += ': ' + err.message;
        }
        
        showToast(errorMessage, 'error');
      }).finally(() => {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      });
    } else {
      console.error('Firebase database not available');
      showToast('ไม่สามารถเชื่อมต่อฐานข้อมูลได้', 'error');
      submitBtn.textContent = originalText;
      submitBtn.disabled = false;
    }
  };

  if (file && file.size > 0) {
    // บีบอัดรูปภาพก่อนบันทึก
    compressImage(file, 800, 0.7).then(compressedDataUrl => {
      saveStudent(compressedDataUrl);
    }).catch(error => {
      console.error('Error compressing image:', error);
      showToast('เกิดข้อผิดพลาดในการบีบอัดรูปภาพ', 'error');
      submitBtn.textContent = originalText;
      submitBtn.disabled = false;
    });
  } else {
    saveStudent(null);
  }
});

// ฟังก์ชันป้องกัน XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ฟังก์ชัน render เหมือนเดิม
function renderPortfolios(data = portfolios) {
  const grid = document.getElementById('portfolioGrid');
  if (!data || data.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>ยังไม่มีข้อมูลนักศึกษา</h3>
        <p>เป็นคนแรกที่แบ่งปันข้อมูลของคุณกับทุกคน!</p>
      </div>
    `;
    return;
  }
  grid.innerHTML = data.map(student => {
    const imageHtml = student.coverprom 
      ? `<img src="${escapeHtml(student.coverprom)}" alt="Portfolio Cover" style="width:100%;height:100%;object-fit:cover;">`
      : '🎓';
    
    return `
      <div class="portfolio-card">
        <div class="portfolio-image">
          ${imageHtml}
        </div>
        <div class="portfolio-content">
          <h1 class="portfolio-title">${escapeHtml(student.fullName)}</h1>
          <p class="portfolio-owner">ชื่อเล่น: ${escapeHtml(student.nickname)}</p>
          <div class="portfolio-category">ปีที่จบการศึกษา: ${escapeHtml(student.graduationYear)}</div>
          <div class="portfolio-Kananame">${escapeHtml(student.Kananame)}</div>
          <p class="portfolio-description">สาขา: ${escapeHtml(student.Sakaname)}</p>
          <p class="portfolio-description">${escapeHtml(student.university)}</p>
          <div class="portfolio-links">
            <a href="${escapeHtml(student.portfolioLink)}" target="_blank" rel="noopener noreferrer" class="portfolio-link">🌐 ดู Portfolio</a>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Toast Notification
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  
  // แสดงหลายบรรทัดถ้าเป็น error
  if (type === 'error' && message.includes('\n')) {
    toast.innerHTML = message.split('\n').map(line => `<div>${line}</div>`).join('');
  } else {
    toast.textContent = message;
  }
  
  toast.className = 'show';
  if (type === 'error') {
    toast.style.background = 'linear-gradient(90deg, #e53e3e, #f87171)';
    // แสดงนานขึ้นสำหรับ error
    setTimeout(() => {
      toast.className = toast.className.replace('show', '');
    }, 5000);
  } else {
    toast.style.background = 'linear-gradient(90deg, #44e5af, #44da5a)';
    setTimeout(() => {
      toast.className = toast.className.replace('show', '');
    }, 3000);
  }
}

// ระบบค้นหาคณะ
document.getElementById('searchInput').addEventListener('change', function() {
  const searchTerm = this.value.toLowerCase();
  const filteredPortfolios = portfolios.filter(student =>
    student.Kananame.toLowerCase().includes(searchTerm)
  );
  renderPortfolios(filteredPortfolios);
  if (searchTerm && filteredPortfolios.length > 0) {
    showToast('🔍 พบข้อมูลที่ค้นหาแล้ว!');
  } else if (searchTerm) {
    showToast('ไม่พบข้อมูลที่ค้นหา', 'error');
  }
});

// Hamburger menu toggle
const hamburger = document.getElementById('hamburger');
const hamburgerMenu = document.getElementById('hamburger-menu');

// Hamburger slide menu toggle
if (hamburger && hamburgerMenu) {
  hamburger.addEventListener('click', function(e) {
    e.stopPropagation();
    hamburger.classList.toggle('active');
    hamburgerMenu.classList.toggle('open');
    if (hamburgerMenu.classList.contains('open')) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  });

  // ปิดเมนูเมื่อคลิกข้างนอกเมนูหรือเลือกเมนู
  document.addEventListener('click', function(e) {
    if (
      hamburgerMenu.classList.contains('open') &&
      !hamburgerMenu.contains(e.target) &&
      e.target !== hamburger
    ) {
      hamburger.classList.remove('active');
      hamburgerMenu.classList.remove('open');
      document.body.style.overflow = '';
    }
  });

  // ปิดเมนูเมื่อเลือกเมนู
  hamburgerMenu.addEventListener('click', function(e) {
    if (e.target.tagName === 'A') {
      hamburger.classList.remove('active');
      hamburgerMenu.classList.remove('open');
      document.body.style.overflow = '';
    }
  });
}

// ========================================
// PORTFOLIO SHOWCASE CAROUSEL FUNCTIONS
// ========================================

// เริ่มต้น carousel
function initCarousel() {
  showSlide(currentSlideIndex);
  startAutoSlide();
}

// แสดง slide ตาม index
function showSlide(n) {
  const slides = document.querySelectorAll('.showcase-card');
  const dots = document.querySelectorAll('.dot');
  
  if (!slides.length) return;
  
  // วนกลับไปหน้าแรกถ้าเกิน
  if (n > slides.length) {
    currentSlideIndex = 1;
  }
  // วนไปหน้าสุดท้ายถ้าน้อยกว่า
  if (n < 1) {
    currentSlideIndex = slides.length;
  }
  
  // ซ่อนทุก slide
  slides.forEach(slide => {
    slide.classList.remove('active');
  });
  
  // ลบ active จากทุก dot
  dots.forEach(dot => {
    dot.classList.remove('active');
  });
  
  // แสดง slide และ dot ที่ต้องการ
  slides[currentSlideIndex - 1].classList.add('active');
  dots[currentSlideIndex - 1].classList.add('active');
}

// เปลี่ยน slide (ปุ่มลูกศร)
function changeSlide(n) {
  showSlide(currentSlideIndex += n);
  resetAutoSlide();
}

// ไปยัง slide ที่เลือก (dots)
function currentSlide(n) {
  showSlide(currentSlideIndex = n);
  resetAutoSlide();
}

// เริ่มการเลื่อนอัตโนมัติ
function startAutoSlide() {
  autoSlideInterval = setInterval(() => {
    currentSlideIndex++;
    showSlide(currentSlideIndex);
  }, 4000); // เปลี่ยนทุก 4 วินาที
}

// รีเซ็ตการเลื่อนอัตโนมัติ
function resetAutoSlide() {
  clearInterval(autoSlideInterval);
  startAutoSlide();
}

// หยุดการเลื่อนอัตโนมัติเมื่อ hover
setTimeout(() => {
  const showcase = document.querySelector('.portfolio-showcase');
  if (showcase) {
    showcase.addEventListener('mouseenter', () => {
      clearInterval(autoSlideInterval);
    });
    
    showcase.addEventListener('mouseleave', () => {
      startAutoSlide();
    });
  }
}, 1000);

// ========================================
// MOBILE MENU FUNCTIONS
// ========================================

// ฟังก์ชันเปิด/ปิด mobile menu
function toggleMobileMenu() {
  const mobileMenu = document.getElementById('mobileMenu');
  const hamburger = document.querySelector('.hamburger');
  const overlay = document.querySelector('.mobile-overlay');
  
  mobileMenu.classList.toggle('open');
  hamburger.classList.toggle('active');
  
  // สร้าง overlay ถ้ายังไม่มี
  if (!overlay) {
    const newOverlay = document.createElement('div');
    newOverlay.className = 'mobile-overlay';
    newOverlay.onclick = closeMobileMenu;
    document.body.appendChild(newOverlay);
  }
  
  // แสดง/ซ่อน overlay
  const currentOverlay = document.querySelector('.mobile-overlay');
  if (mobileMenu.classList.contains('open')) {
    currentOverlay.classList.add('active');
    document.body.style.overflow = 'hidden'; // ป้องกันการ scroll
  } else {
    currentOverlay.classList.remove('active');
    document.body.style.overflow = ''; // เปิดการ scroll
  }
}

// ฟังก์ชันปิด mobile menu
function closeMobileMenu() {
  const mobileMenu = document.getElementById('mobileMenu');
  const hamburger = document.querySelector('.hamburger');
  const overlay = document.querySelector('.mobile-overlay');
  
  mobileMenu.classList.remove('open');
  hamburger.classList.remove('active');
  
  if (overlay) {
    overlay.classList.remove('active');
  }
  
  document.body.style.overflow = ''; // เปิดการ scroll
}

// ปิด mobile menu เมื่อกด ESC
document.addEventListener('keydown', function(event) {
  if (event.key === 'Escape') {
    closeMobileMenu();
  }
});

// ปิด mobile menu เมื่อ resize หน้าจอเป็นขนาดใหญ่
window.addEventListener('resize', function() {
  if (window.innerWidth > 768) {
    closeMobileMenu();
  }
});