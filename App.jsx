import { useState, useEffect } from 'react';
import './index.css';

function App() {
  const [packages, setPackages] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [bookingData, setBookingData] = useState({ name: '', phone: '', date: '', service: '', paymentMode: 'Advance Payment', price: 0 });
  
  const [isAdminView, setIsAdminView] = useState(false);
  const [adminTab, setAdminTab] = useState('orders'); 
  const [bookingsList, setBookingsList] = useState([]);
  const [settings, setSettings] = useState({});

  const handleInputChange = (e) => {
    setBookingData({ ...bookingData, [e.target.name]: e.target.value });
  };

  useEffect(() => {
    fetchData();
    // Agar pehle se login kiya hua hai, toh seedha dashboard kholo
    if (localStorage.getItem('adminToken')) {
      setIsAdminView(true);
      fetchAdminData();
    }
  }, []);

  const fetchData = async () => {
    try {
      const pkgRes = await fetch('http://localhost:5000/api/packages');
      if(pkgRes.ok) setPackages(await pkgRes.json());
      const galRes = await fetch('http://localhost:5000/api/gallery');
      if(galRes.ok) setGallery(await galRes.json());
    } catch (error) { console.error("Backend offline."); }
  };

  // Helper Function: Header mein token jodkar aage bhejna
  const getAuthHeaders = () => {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
    };
  };

  // --- ADMIN LOGIN & LOGOUT ---
  const handleAdminLogin = async () => {
    const user = prompt("Username:");
    const pass = prompt("Password:");
    try {
      const res = await fetch('https://vaibhavi-backend.onrender.com', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user, pass })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('adminToken', data.token); // Browser me Token Save karna
        setSettings({ rzpKeyId: data.settings.rzpKeyId }); 
        setIsAdminView(true);
        fetchAdminData();
      } else { alert("Galat Username ya Password!"); }
    } catch (error) { alert("Backend server offline hai."); }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken'); // Logout par Token delete karna
    setIsAdminView(false);
  };

  // --- ADMIN FETCH WITH SECURITY TOKEN ---
  const fetchAdminData = async () => {
    try {
      const bRes = await fetch('http://localhost:5000/api/bookings', { headers: getAuthHeaders() });
      if (bRes.status === 401 || bRes.status === 400) {
          handleLogout(); // Token expire ho gaya toh bahar nikal do
          return alert("Session expired, please login again.");
      }
      setBookingsList(await bRes.json());
      fetchData(); 
    } catch(err) { console.error(err); }
  };

  // --- PROTECTED ADMIN ACTIONS ---
  const handleAddPackage = async (e) => {
    e.preventDefault();
    const pkg = { title: e.target.title.value, price: e.target.price.value, desc: e.target.desc.value };
    await fetch('http://localhost:5000/api/packages', { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(pkg) });
    e.target.reset(); fetchAdminData();
  };

  const handleAddGallery = async (e) => {
    e.preventDefault();
    const item = { type: e.target.type.value, url: e.target.url.value };
    await fetch('http://localhost:5000/api/gallery', { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(item) });
    e.target.reset(); fetchAdminData();
  };

  const handleUpdateSettings = async (e) => {
    e.preventDefault();
    await fetch('http://localhost:5000/api/settings', { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(settings) });
    alert("Settings Updated! Password Encrypt ho gaya hai. Dobara login karein.");
    handleLogout();
  };

  const deleteItem = async (route, id) => {
    await fetch(`http://localhost:5000/api/${route}/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    fetchAdminData();
  };

  const updateStatus = async (id, newStatus) => {
    await fetch(`http://localhost:5000/api/bookings/${id}`, { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({status: newStatus}) });
    fetchAdminData();
  };

  // --- PUBLIC BOOKING LOGIC ---
  const loadRazorpayScript = () => new Promise((resolve) => {
    const script = document.createElement('script'); script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true); document.body.appendChild(script);
  });

  const submitBooking = async (e) => {
    e.preventDefault();
    if (!bookingData.service) return alert("Select a service first!");

    let paymentAmount = bookingData.paymentMode === 'Full Payment' ? bookingData.price : 500;
    const res = await loadRazorpayScript();
    if (!res) return alert("Razorpay fail!");

    try {
      const orderRes = await fetch('http://localhost:5000/api/create-payment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: paymentAmount }) });
      const orderData = await orderRes.json();

      const options = {
        key: orderData.keyId, amount: orderData.amount, currency: "INR", name: "Vaibhavi Makeover", description: bookingData.service, order_id: orderData.id,
        handler: async function (response) {
          const finalData = { ...bookingData, paymentId: response.razorpay_payment_id };
          await fetch('http://localhost:5000/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(finalData) });
          alert("Payment Successful! Booking Confirmed!");
        },
        prefill: { name: bookingData.name, contact: bookingData.phone }, theme: { color: "#B76E79" }
      };
      new window.Razorpay(options).open();
    } catch (err) { alert("Server Error or Invalid Keys!"); }
  };

  // ================= ADMIN DASHBOARD UI =================
  if (isAdminView) {
    return (
      <div className="container" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h2>Admin Portal (Secure Mode 🛡️)</h2>
          <button onClick={handleLogout} style={{ background: '#e74c3c' }}>Logout</button>
        </div>
        
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <button onClick={()=>setAdminTab('orders')} style={{ background: adminTab === 'orders' ? '#B76E79' : '#3D3D3D' }}>Orders</button>
          <button onClick={()=>setAdminTab('packages')} style={{ background: adminTab === 'packages' ? '#B76E79' : '#3D3D3D' }}>Manage Packages</button>
          <button onClick={()=>setAdminTab('gallery')} style={{ background: adminTab === 'gallery' ? '#B76E79' : '#3D3D3D' }}>Manage Gallery</button>
          <button onClick={()=>setAdminTab('settings')} style={{ background: adminTab === 'settings' ? '#B76E79' : '#3D3D3D' }}>Security Settings</button>
        </div>

        <div style={{ background: 'white', padding: '20px', borderRadius: '10px', overflowX: 'auto' }}>
          {/* ORDERS */}
          {adminTab === 'orders' && (
            <table style={{ width: '100%', textAlign: 'left', minWidth: '600px' }}>
              <thead><tr><th>Name</th><th>Service</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {bookingsList.map(o => (
                  <tr key={o._id} style={{ borderBottom: '1px solid #eee' }}>
                    <td style={{ padding: '10px 0' }}>{o.name}</td><td>{o.service}</td>
                    <td style={{ color: o.status === 'Pending' ? 'red' : 'green', fontWeight: 'bold' }}>{o.status}</td>
                    <td>{o.status === 'Pending' && <button onClick={() => updateStatus(o._id, 'Accepted')} style={{ background: '#2ecc71', padding: '5px 10px' }}>Accept</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* PACKAGES */}
          {adminTab === 'packages' && (
            <div>
              <h3>Add New Package</h3>
              <form onSubmit={handleAddPackage} style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <input name="title" placeholder="Package Name" required style={{ flex: 1, minWidth: '200px' }} />
                <input name="price" type="number" placeholder="Price (₹)" required style={{ flex: 1, minWidth: '100px' }} />
                <input name="desc" placeholder="Description" required style={{ flex: 2, minWidth: '200px' }} />
                <button type="submit">Add Package</button>
              </form>
              <ul style={{ listStyle: 'none', padding: 0 }}>
                {packages.map(p => (
                  <li key={p._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', borderBottom: '1px solid #eee' }}>
                    <span><strong>{p.title}</strong> - ₹{p.price} <br/><small>{p.desc}</small></span>
                    <button onClick={()=>deleteItem('packages', p._id)} style={{ background: '#e74c3c', height: 'fit-content' }}>Delete</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* GALLERY */}
          {adminTab === 'gallery' && (
            <div>
              <h3>Add Gallery Item</h3>
              <form onSubmit={handleAddGallery} style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <select name="type" style={{ width: 'auto' }}>
                  <option value="image">Image Link</option><option value="youtube">YouTube Embed Link</option><option value="instagram">Instagram Reel Link</option>
                </select>
                <input name="url" placeholder="Paste Full URL Here" required style={{flex:1, minWidth: '200px'}} />
                <button type="submit">Add to Gallery</button>
              </form>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px' }}>
                {gallery.map(g => (
                  <div key={g._id} style={{ border: '1px solid #ccc', padding: '10px', borderRadius: '10px', textAlign: 'center' }}>
                    <p style={{ fontWeight: 'bold', marginBottom: '10px' }}>{g.type.toUpperCase()}</p>
                    <button onClick={()=>deleteItem('gallery', g._id)} style={{ background: '#e74c3c' }}>Delete Item</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {adminTab === 'settings' && (
            <form onSubmit={handleUpdateSettings}>
              <h3 style={{ color: '#d63031' }}>⚠️ High Security Setup</h3>
              <p style={{ fontSize: '14px', marginBottom: '15px' }}>Yahan jo password aap save karenge, woh database mein hamesha ke liye encrypt ho jayega.</p>
              <label>New Username</label>
              <input value={settings.adminUser || ''} onChange={e => setSettings({...settings, adminUser: e.target.value})} required />
              <label>New Password</label>
              <input type="text" value={settings.adminPass || ''} onChange={e => setSettings({...settings, adminPass: e.target.value})} required />
              
              <h3 style={{ marginTop: '20px' }}>Razorpay Keys</h3>
              <label>Key ID</label>
              <input value={settings.rzpKeyId || ''} onChange={e => setSettings({...settings, rzpKeyId: e.target.value})} required />
              <label>Secret Key</label>
              <input type="password" value={settings.rzpSecret || ''} onChange={e => setSettings({...settings, rzpSecret: e.target.value})} required />
              
              <button type="submit" style={{ width: '100%', marginTop: '15px', padding: '15px', background: '#2ecc71' }}>Save Encrypted Settings</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ================= MAIN WEBSITE UI =================
  return (
    <div>
      <header>
        <div className="container nav-container">
          <h1>Vaibhavi Makeover</h1>
          <nav>
            <a href="#services">Services</a><a href="#gallery">Gallery</a><a href="#booking">Book Now</a>
            <a className="admin-btn" onClick={handleAdminLogin}>Admin Portal</a>
          </nav>
        </div>
      </header>

      <section className="hero"><h2>Luxury Parlour Web App</h2></section>

      <section id="services" className="container">
        <h2 className="section-title">Our Services</h2>
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {packages.length === 0 ? <p style={{ color: '#888' }}>No packages available right now.</p> : packages.map(pkg => (
            <div key={pkg._id} className="card">
              <h3>{pkg.title}</h3><p style={{ minHeight: '40px', fontSize: '14px', color: '#666' }}>{pkg.desc}</p><div className="price">₹{pkg.price}</div>
              <button onClick={() => { setBookingData({...bookingData, service: pkg.title, price: pkg.price}); window.location.href = '#booking'; }}>Select Package</button>
            </div>
          ))}
        </div>
      </section>

      <section id="gallery" className="container">
        <h2 className="section-title">Our Work</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
          {gallery.length === 0 ? <p style={{ textAlign: 'center', width: '100%', color: '#888' }}>Gallery is empty.</p> : gallery.map(item => (
            <div key={item._id} style={{ borderRadius: '15px', overflow: 'hidden', boxShadow: 'var(--card-shadow)', background: '#fff' }}>
              {item.type === 'image' && <img src={item.url} alt="work" style={{ width: '100%', height: '250px', objectFit: 'cover' }} />}
              {item.type === 'youtube' && <iframe width="100%" height="250" src={item.url} frameBorder="0" allowFullScreen></iframe>}
              {item.type === 'instagram' && <iframe src={item.url + "embed"} width="100%" height="250" frameBorder="0" scrolling="no"></iframe>}
            </div>
          ))}
        </div>
      </section>

      <section id="booking" className="container">
        <h2 className="section-title">Book Appointment</h2>
        <form className="booking-form" onSubmit={submitBooking}>
          <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '250px' }}><label>Customer Name</label><input type="text" name="name" value={bookingData.name} onChange={handleInputChange} required /></div>
            <div style={{ flex: 1, minWidth: '250px' }}><label>Phone Number</label><input type="tel" name="phone" value={bookingData.phone} onChange={handleInputChange} required /></div>
          </div>
          <label>Date & Time</label><input type="datetime-local" name="date" value={bookingData.date} onChange={handleInputChange} required />
          <label>Select Package</label>
          <select name="service" value={bookingData.service} onChange={(e) => { const selectedPkg = packages.find(p => p.title === e.target.value); setBookingData({...bookingData, service: e.target.value, price: selectedPkg ? selectedPkg.price : 0}); }} required>
            <option value="" disabled>Choose Package...</option>
            {packages.map(p => <option key={p._id} value={p.title}>{p.title} (₹{p.price})</option>)}
          </select>
          <label>Payment Mode</label>
          <div className="radio-group" style={{ display: 'flex', gap: '15px', marginTop: '10px', marginBottom: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><input type="radio" name="paymentMode" value="Advance Payment" checked={bookingData.paymentMode === 'Advance Payment'} onChange={handleInputChange} /> Advance (₹500)</label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}><input type="radio" name="paymentMode" value="Full Payment" checked={bookingData.paymentMode === 'Full Payment'} onChange={handleInputChange} /> Full Payment</label>
          </div>
          <button type="submit" style={{width: '100%', padding: '15px', fontSize: '18px'}}>Pay & Confirm Booking</button>
        </form>
      </section>
    </div>
  );
}

export default App;