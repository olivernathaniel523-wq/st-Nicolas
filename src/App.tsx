import React, { useState, useEffect } from 'react';
import { 
  Pill, ShoppingCart, Package, Users, FileText, BarChart3, Settings, 
  Search, Plus, Trash2, Edit, CheckCircle, AlertTriangle, XCircle, 
  LogOut, Shield, DollarSign, Calendar, Clock, RefreshCw, Printer, 
  UserCheck, Stethoscope, ArrowUpRight, Filter, ChevronRight, Menu, X,
  Check, Lock, Mail, User, Sparkles
} from 'lucide-react';
import { 
  db, auth, googleProvider,
  signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut,
  collection, getDocs, addDoc, updateDoc, deleteDoc, setDoc, doc, onSnapshot, query, orderBy, limit
} from './firebase';
import { GoogleGenAI } from '@google/genai';

// Types
interface Medicine {
  id: string;
  name: string;
  category: 'Prescription' | 'OTC' | 'Vitamins' | 'First Aid' | 'Medical Equipment';
  batchNumber: string;
  expiryDate: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  supplier: string;
  description: string;
  createdAt: string;
}

interface CartItem {
  medicine: Medicine;
  quantity: number;
}

interface Transaction {
  id: string;
  cashierId: string;
  cashierName: string;
  items: { medicineId: string; name: string; price: number; quantity: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paymentMethod: 'Cash' | 'Card' | 'HMO Insurance' | 'Mobile Money';
  customerName: string;
  createdAt: string;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  loyaltyPoints: number;
  createdAt: string;
}

interface Prescription {
  id: string;
  patientName: string;
  doctorName: string;
  diagnosis: string;
  medicines: { name: string; quantity: number; dosage: string }[];
  status: 'pending' | 'dispensed' | 'rejected';
  issuedDate: string;
  dispensedBy?: string;
  createdAt: string;
}

interface UserProfile {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'pharmacist' | 'cashier';
}

const INITIAL_MEDICINES: Omit<Medicine, 'id'>[] = [
  { name: 'Panadol Extra (500mg)', category: 'OTC', batchNumber: 'PAN-2026-01', expiryDate: '2028-05-12', buyPrice: 1.50, sellPrice: 3.00, stock: 250, minStock: 30, supplier: 'GlaxoSmithKline', description: 'Fast pain relief for headaches, toothaches and fever.', createdAt: new Date().toISOString() },
  { name: 'Amoxicillin Capsules (500mg)', category: 'Prescription', batchNumber: 'AMX-2026-08', expiryDate: '2027-11-20', buyPrice: 4.00, sellPrice: 8.50, stock: 120, minStock: 25, supplier: 'Pfizer Pharma', description: 'Broad-spectrum antibiotic for bacterial infections.', createdAt: new Date().toISOString() },
  { name: 'Metformin Hydrochloride (850mg)', category: 'Prescription', batchNumber: 'MET-2025-12', expiryDate: '2028-01-15', buyPrice: 3.20, sellPrice: 6.75, stock: 85, minStock: 20, supplier: 'Merck Healthcare', description: 'First-line medication for type 2 diabetes management.', createdAt: new Date().toISOString() },
  { name: 'Ibuprofen Tablets (400mg)', category: 'OTC', batchNumber: 'IBU-2026-03', expiryDate: '2028-08-30', buyPrice: 1.80, sellPrice: 4.00, stock: 190, minStock: 30, supplier: 'Reckitt Benckiser', description: 'Anti-inflammatory and pain relief medication.', createdAt: new Date().toISOString() },
  { name: 'Vitamin C + Zinc (1000mg)', category: 'Vitamins', batchNumber: 'VIT-2026-09', expiryDate: '2029-03-10', buyPrice: 5.00, sellPrice: 11.00, stock: 140, minStock: 25, supplier: 'Bayer Health', description: 'Immune system booster chewable tablets.', createdAt: new Date().toISOString() },
  { name: 'Omeprazole Capsules (20mg)', category: 'Prescription', batchNumber: 'OMP-2026-04', expiryDate: '2027-09-05', buyPrice: 3.50, sellPrice: 7.50, stock: 15, minStock: 20, supplier: 'AstraZeneca', description: 'Proton pump inhibitor for acid reflux and ulcers.', createdAt: new Date().toISOString() },
  { name: 'Ciprofloxacin Tablets (500mg)', category: 'Prescription', batchNumber: 'CIP-2026-02', expiryDate: '2026-12-15', buyPrice: 6.00, sellPrice: 13.00, stock: 8, minStock: 15, supplier: 'Sanofi', description: 'Antibiotic used to treat various bacterial infections.', createdAt: new Date().toISOString() },
  { name: 'Cetirizine Allergy Relief (10mg)', category: 'OTC', batchNumber: 'CET-2026-05', expiryDate: '2028-06-25', buyPrice: 2.00, sellPrice: 4.50, stock: 110, minStock: 20, supplier: 'Johnson & Johnson', description: 'Non-drowsy antihistamine for hayfever and allergies.', createdAt: new Date().toISOString() },
  { name: 'First Aid Trauma Kit', category: 'First Aid', batchNumber: 'FAK-2026-01', expiryDate: '2030-01-01', buyPrice: 15.00, sellPrice: 32.00, stock: 25, minStock: 5, supplier: 'RedCross Supplies', description: 'Comprehensive emergency medical kit for home and travel.', createdAt: new Date().toISOString() },
  { name: 'Digital Blood Pressure Monitor', category: 'Medical Equipment', batchNumber: 'DBP-2026-01', expiryDate: '2032-01-01', buyPrice: 25.00, sellPrice: 55.00, stock: 12, minStock: 4, supplier: 'Omron Healthcare', description: 'Automatic upper arm blood pressure monitor with digital display.', createdAt: new Date().toISOString() },
];

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<'admin' | 'pharmacist' | 'cashier'>('cashier');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<'pos' | 'inventory' | 'prescriptions' | 'customers' | 'reports' | 'staff' | 'ai'>('pos');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firestore Data State
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // POS State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState<string>('All');
  const [selectedCustomer, setSelectedCustomer] = useState<string>('Walk-in Customer');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'HMO Insurance' | 'Mobile Money'>('Cash');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [receiptModalTx, setReceiptModalTx] = useState<Transaction | null>(null);

  // Inventory State
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState('All');
  const [medicineModalOpen, setMedicineModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [medForm, setMedForm] = useState<{
    name: string;
    category: Medicine['category'];
    batchNumber: string;
    expiryDate: string;
    buyPrice: number;
    sellPrice: number;
    stock: number;
    minStock: number;
    supplier: string;
    description: string;
  }>({
    name: '', category: 'OTC', batchNumber: '', expiryDate: '',
    buyPrice: 0, sellPrice: 0, stock: 0, minStock: 10, supplier: '', description: ''
  });

  // Prescription Modal State
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [rxForm, setRxForm] = useState({ patientName: '', doctorName: '', diagnosis: '', medicineName: '', quantity: 1, dosage: '' });

  // Customer Modal State
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [custForm, setCustForm] = useState({ name: '', phone: '', email: '', address: '' });

  // AI Assistant State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Fetch or create user profile
        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userDocSnap = await getDocs(query(collection(db, 'users')));
          let foundProfile: UserProfile | null = null;
          userDocSnap.forEach((d) => {
            const data = d.data() as UserProfile;
            if (data.uid === currentUser.uid || data.email === currentUser.email) {
              foundProfile = data;
            }
          });

          if (foundProfile) {
            setUserProfile(foundProfile);
          } else {
            const newProfile: UserProfile = {
              uid: currentUser.uid,
              email: currentUser.email || '',
              name: currentUser.displayName || currentUser.email?.split('@')[0] || 'Staff User',
              role: currentUser.email?.includes('admin') ? 'admin' : 'cashier'
            };
            await setDoc(doc(db, 'users', currentUser.uid), newProfile);
            setUserProfile(newProfile);
          }
        } catch (err) {
          console.error('Error fetching user profile:', err);
        }
      } else {
        setUserProfile(null);
      }
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  // Real-time Firestore Subscriptions
  useEffect(() => {
    if (!user) return;
    setDataLoading(true);

    const unsubMeds = onSnapshot(collection(db, 'medicines'), (snapshot) => {
      const list: Medicine[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Medicine));
      setMedicines(list);
    }, (err) => console.error('Medicines sync error:', err));

    const unsubTx = onSnapshot(collection(db, 'transactions'), (snapshot) => {
      const list: Transaction[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      setTransactions(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (err) => console.error('Transactions sync error:', err));

    const unsubCust = onSnapshot(collection(db, 'customers'), (snapshot) => {
      const list: Customer[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer));
      setCustomers(list);
    }, (err) => console.error('Customers sync error:', err));

    const unsubRx = onSnapshot(collection(db, 'prescriptions'), (snapshot) => {
      const list: Prescription[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prescription));
      setPrescriptions(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (err) => console.error('Prescriptions sync error:', err));

    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const list: UserProfile[] = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setUsersList(list);
      setDataLoading(false);
    }, (err) => console.error('Users sync error:', err));

    return () => {
      unsubMeds();
      unsubTx();
      unsubCust();
      unsubRx();
      unsubUsers();
    };
  }, [user]);

  // Seed Demo Data
  const handleSeedData = async () => {
    try {
      setDataLoading(true);
      // Seed Medicines if empty
      for (const m of INITIAL_MEDICINES) {
        await addDoc(collection(db, 'medicines'), m);
      }
      // Seed Customers
      await addDoc(collection(db, 'customers'), {
        name: 'John Doe', phone: '+1 555-0192', email: 'john@example.com', address: '123 Health Ave, St Nicolas City', loyaltyPoints: 120, createdAt: new Date().toISOString()
      });
      await addDoc(collection(db, 'customers'), {
        name: 'Maria Santos', phone: '+1 555-8831', email: 'maria@example.com', address: '456 Wellness Blvd', loyaltyPoints: 45, createdAt: new Date().toISOString()
      });
      // Seed Prescription
      await addDoc(collection(db, 'prescriptions'), {
        patientName: 'John Doe', doctorName: 'Dr. Robert Thorne, MD', diagnosis: 'Acute Bronchitis & Bacterial Infection',
        medicines: [{ name: 'Amoxicillin Capsules (500mg)', quantity: 20, dosage: '1 capsule 3 times daily' }],
        status: 'pending', issuedDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString()
      });
      alert('St Nicolas Pharmacy sample database seeded successfully!');
    } catch (err: any) {
      console.error('Error seeding data:', err);
      alert('Error seeding data: ' + err.message);
    } finally {
      setDataLoading(false);
    }
  };

  // Auth Handlers
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, emailInput, passwordInput);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, emailInput, passwordInput);
      const newProf: UserProfile = {
        uid: cred.user.uid,
        email: emailInput,
        name: nameInput || emailInput.split('@')[0],
        role: roleInput
      };
      await setDoc(doc(db, 'users', cred.user.uid), newProf);
      setUserProfile(newProf);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleQuickDemoLogin = async (demoRole: 'admin' | 'pharmacist' | 'cashier') => {
    try {
      const email = `${demoRole}@stnicolas.med`;
      const pass = 'Password123!';
      try {
        await signInWithEmailAndPassword(auth, email, pass);
      } catch {
        const cred = await createUserWithEmailAndPassword(auth, email, pass);
        const newProf: UserProfile = {
          uid: cred.user.uid,
          email,
          name: `Demo ${demoRole.charAt(0).toUpperCase() + demoRole.slice(1)}`,
          role: demoRole
        };
        await setDoc(doc(db, 'users', cred.user.uid), newProf);
        setUserProfile(newProf);
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  // POS Actions
  const addToCart = (med: Medicine) => {
    if (med.stock <= 0) {
      alert('This medicine is currently out of stock!');
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.medicine.id === med.id);
      if (existing) {
        if (existing.quantity >= med.stock) {
          alert('Cannot add more than available stock.');
          return prev;
        }
        return prev.map(item => item.medicine.id === med.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { medicine: med, quantity: 1 }];
    });
  };

  const updateCartQty = (medicineId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.medicine.id === medicineId) {
        const newQty = item.quantity + delta;
        if (newQty <= 0) return null;
        if (newQty > item.medicine.stock) {
          alert('Exceeds available stock.');
          return item;
        }
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(Boolean) as CartItem[]);
  };

  const removeFromCart = (medicineId: string) => {
    setCart(prev => prev.filter(item => item.medicine.id !== medicineId));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.medicine.sellPrice * item.quantity), 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const taxable = subtotal - discountAmount;
  const taxAmount = taxable * 0.05; // 5% VAT tax for pharmacy
  const grandTotal = taxable + taxAmount;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const paidNum = parseFloat(amountPaid) || grandTotal;
    if (paymentMethod === 'Cash' && paidNum < grandTotal) {
      alert('Amount paid is less than grand total!');
      return;
    }

    try {
      const txData: Omit<Transaction, 'id'> = {
        cashierId: user?.uid || 'guest',
        cashierName: userProfile?.name || user?.email || 'Cashier',
        items: cart.map(i => ({ medicineId: i.medicine.id, name: i.medicine.name, price: i.medicine.sellPrice, quantity: i.quantity })),
        subtotal,
        discount: discountAmount,
        tax: taxAmount,
        total: grandTotal,
        paymentMethod,
        customerName: selectedCustomer,
        createdAt: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'transactions'), txData);

      // Deduct stock
      for (const item of cart) {
        const medRef = doc(db, 'medicines', item.medicine.id);
        const newStock = Math.max(0, item.medicine.stock - item.quantity);
        await updateDoc(medRef, { stock: newStock });
      }

      const completedTx: Transaction = { id: docRef.id, ...txData };
      setReceiptModalTx(completedTx);
      setCart([]);
      setAmountPaid('');
      setDiscountPercent(0);
    } catch (err: any) {
      console.error('Checkout error:', err);
      alert('Checkout failed: ' + err.message);
    }
  };

  // Inventory Save
  const handleSaveMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMedicine) {
        await updateDoc(doc(db, 'medicines', editingMedicine.id), medForm);
      } else {
        await addDoc(collection(db, 'medicines'), {
          ...medForm,
          createdAt: new Date().toISOString()
        });
      }
      setMedicineModalOpen(false);
      setEditingMedicine(null);
      setMedForm({ name: '', category: 'OTC', batchNumber: '', expiryDate: '', buyPrice: 0, sellPrice: 0, stock: 0, minStock: 10, supplier: '', description: '' });
    } catch (err: any) {
      alert('Error saving medicine: ' + err.message);
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this medicine from inventory?')) {
      await deleteDoc(doc(db, 'medicines', id));
    }
  };

  // Prescription Save
  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'prescriptions'), {
        patientName: rxForm.patientName,
        doctorName: rxForm.doctorName,
        diagnosis: rxForm.diagnosis,
        medicines: [{ name: rxForm.medicineName, quantity: rxForm.quantity, dosage: rxForm.dosage }],
        status: 'pending',
        issuedDate: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString()
      });
      setRxModalOpen(false);
      setRxForm({ patientName: '', doctorName: '', diagnosis: '', medicineName: '', quantity: 1, dosage: '' });
    } catch (err: any) {
      alert('Error saving prescription: ' + err.message);
    }
  };

  const handleDispenseRx = async (rx: Prescription) => {
    try {
      // Find matching medicine in inventory and deduct stock if possible
      for (const rxMed of rx.medicines) {
        const foundMed = medicines.find(m => m.name.toLowerCase().includes(rxMed.name.toLowerCase()) || rxMed.name.toLowerCase().includes(m.name.toLowerCase()));
        if (foundMed) {
          const newStock = Math.max(0, foundMed.stock - rxMed.quantity);
          await updateDoc(doc(db, 'medicines', foundMed.id), { stock: newStock });
        }
      }
      await updateDoc(doc(db, 'prescriptions', rx.id), {
        status: 'dispensed',
        dispensedBy: userProfile?.name || 'Pharmacist'
      });
    } catch (err: any) {
      alert('Error dispensing prescription: ' + err.message);
    }
  };

  // Customer Save
  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'customers'), {
        ...custForm,
        loyaltyPoints: 10,
        createdAt: new Date().toISOString()
      });
      setCustModalOpen(false);
      setCustForm({ name: '', phone: '', email: '', address: '' });
    } catch (err: any) {
      alert('Error saving customer: ' + err.message);
    }
  };

  // AI Assistant Query
  const handleAskAI = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiResponse('');
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
      const ai = new GoogleGenAI({ apiKey });
      const inventorySummary = medicines.map(m => `${m.name} (${m.category}): stock ${m.stock}, price $${m.sellPrice}, expiry ${m.expiryDate}`).join('\n');
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `You are St Nicolas Pharmacy Expert AI clinical and inventory advisor.
Here is our current inventory state:
${inventorySummary}

User question or request: ${aiPrompt}

Provide professional pharmaceutical advice, dosage guidelines, drug interaction warnings, or inventory restocking recommendations.`
      });
      setAiResponse(response.text || 'No response generated.');
    } catch (err: any) {
      setAiResponse('AI Assistant Error: ' + err.message);
    } finally {
      setAiLoading(false);
    }
  };

  // Loading Auth Screen
  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-lg font-medium text-teal-400">Loading St Nicolas Pharmacy System...</p>
        </div>
      </div>
    );
  }

  // Auth Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950 flex items-center justify-center p-4">
        <div className="bg-slate-900/90 backdrop-blur-xl border border-teal-500/30 rounded-2xl shadow-2xl w-full max-w-md p-8 text-white">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-teal-500/20 border border-teal-500/50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-teal-400 shadow-lg shadow-teal-500/20">
              <Pill className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-400 to-emerald-300 bg-clip-text text-transparent">
              St Nicolas Pharmacy
            </h1>
            <p className="text-slate-400 text-sm mt-1">Professional POS & Management System</p>
          </div>

          {authError && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200 text-sm">
              {authError}
            </div>
          )}

          {/* Quick Demo Logins */}
          <div className="mb-6 bg-slate-800/80 p-4 rounded-xl border border-slate-700">
            <p className="text-xs font-semibold text-teal-400 uppercase tracking-wider mb-2 text-center">Quick Demo Access</p>
            <div className="grid grid-cols-3 gap-2">
              <button 
                onClick={() => handleQuickDemoLogin('admin')}
                className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium py-2 px-2 rounded-lg transition shadow">
                Admin
              </button>
              <button 
                onClick={() => handleQuickDemoLogin('pharmacist')}
                className="bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium py-2 px-2 rounded-lg transition shadow">
                Pharmacist
              </button>
              <button 
                onClick={() => handleQuickDemoLogin('cashier')}
                className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-medium py-2 px-2 rounded-lg transition shadow">
                Cashier
              </button>
            </div>
          </div>

          <div className="relative flex py-2 items-center mb-6">
            <div className="flex-grow border-t border-slate-700"></div>
            <span className="flex-shrink mx-4 text-slate-500 text-xs uppercase">or sign in with email</span>
            <div className="flex-grow border-t border-slate-700"></div>
          </div>

          <form onSubmit={authMode === 'login' ? handleEmailLogin : handleEmailSignup} className="space-y-4">
            {authMode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    required
                    value={nameInput} 
                    onChange={e => setNameInput(e.target.value)}
                    placeholder="Dr. Nicholas / Cashier Jane" 
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-teal-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                  <select 
                    value={roleInput} 
                    onChange={e => setRoleInput(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-teal-500 text-sm">
                    <option value="cashier">Cashier</option>
                    <option value="pharmacist">Pharmacist</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input 
                  type="email" 
                  required
                  value={emailInput} 
                  onChange={e => setEmailInput(e.target.value)}
                  placeholder="pharmacist@stnicolas.med" 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-teal-500 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input 
                  type="password" 
                  required
                  value={passwordInput} 
                  onChange={e => setPasswordInput(e.target.value)}
                  placeholder="••••••••" 
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-white focus:outline-none focus:border-teal-500 text-sm"
                />
              </div>
            </div>

            <button 
              type="submit"
              className="w-full bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-medium py-2.5 rounded-lg transition shadow-lg shadow-teal-500/20 text-sm">
              {authMode === 'login' ? 'Sign In to POS' : 'Create Staff Account'}
            </button>
          </form>

          <button 
            onClick={handleGoogleLogin}
            className="w-full mt-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-medium py-2.5 rounded-lg transition flex items-center justify-center gap-2 text-sm">
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            Sign in with Google
          </button>

          <div className="text-center mt-6">
            <button 
              onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
              className="text-xs text-teal-400 hover:underline">
              {authMode === 'login' ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard / Main App
  const lowStockCount = medicines.filter(m => m.stock <= m.minStock).length;
  const expiredCount = medicines.filter(m => new Date(m.expiryDate) < new Date()).length;
  const nearExpiryCount = medicines.filter(m => {
    const diff = new Date(m.expiryDate).getTime() - new Date().getTime();
    const days = diff / (1000 * 3600 * 24);
    return days > 0 && days <= 90;
  }).length;
  const totalRevenue = transactions.reduce((sum, t) => sum + t.total, 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-30 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-teal-600 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-teal-500/20 text-white">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-white leading-tight flex items-center gap-2">
              St Nicolas Pharmacy
              <span className="text-xs bg-teal-500/20 text-teal-400 px-2 py-0.5 rounded-full border border-teal-500/30">POS & Management</span>
            </h1>
            <p className="text-xs text-slate-400">Branch #01 • Main Dispensary</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-4">
          {medicines.length === 0 && (
            <button 
              onClick={handleSeedData}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow transition">
              <Sparkles className="w-3.5 h-3.5" /> Seed Demo Inventory
            </button>
          )}

          <div className="flex items-center gap-2 bg-slate-800/80 border border-slate-700 px-3 py-1.5 rounded-xl text-xs">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-slate-300">Live Database Synced</span>
          </div>

          <div className="flex items-center gap-3 pl-3 border-l border-slate-800">
            <div className="text-right">
              <p className="text-sm font-semibold text-white">{userProfile?.name || user.email}</p>
              <p className="text-xs text-teal-400 capitalize">{userProfile?.role || 'Staff'}</p>
            </div>
            <button 
              onClick={() => signOut(auth)}
              title="Logout"
              className="p-2 bg-slate-800 hover:bg-red-500/20 text-slate-300 hover:text-red-400 rounded-xl transition border border-slate-700">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 text-slate-300 hover:text-white">
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-slate-900 border-b border-slate-800 p-4 space-y-2">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800">
            <div>
              <p className="font-semibold text-white">{userProfile?.name || user.email}</p>
              <p className="text-xs text-teal-400 capitalize">{userProfile?.role || 'Staff'}</p>
            </div>
            <button onClick={() => signOut(auth)} className="text-red-400 text-xs flex items-center gap-1">
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
          {medicines.length === 0 && (
            <button 
              onClick={handleSeedData}
              className="w-full bg-emerald-600 text-white text-xs py-2 rounded-lg font-medium">
              Seed Demo Inventory
            </button>
          )}
        </div>
      )}

      {/* Main Layout Container */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* Sidebar Nav */}
        <aside className="w-full md:w-64 bg-slate-900/60 border-r border-slate-800 p-4 flex md:flex-col gap-1 overflow-x-auto md:overflow-visible shrink-0">
          <button 
            onClick={() => setActiveTab('pos')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'pos' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
            <ShoppingCart className="w-5 h-5" /> POS Register
          </button>
          <button 
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'inventory' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
            <Package className="w-5 h-5" /> Inventory & Stock
            {(lowStockCount > 0 || expiredCount > 0) && (
              <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                {lowStockCount + expiredCount}
              </span>
            )}
          </button>
          <button 
            onClick={() => setActiveTab('prescriptions')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'prescriptions' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
            <FileText className="w-5 h-5" /> Prescriptions
          </button>
          <button 
            onClick={() => setActiveTab('customers')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'customers' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
            <Users className="w-5 h-5" /> Patients & Customers
          </button>
          <button 
            onClick={() => setActiveTab('reports')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'reports' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
            <BarChart3 className="w-5 h-5" /> Sales & Reports
          </button>
          {userProfile?.role === 'admin' && (
            <button 
              onClick={() => setActiveTab('staff')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'staff' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
              <Shield className="w-5 h-5" /> Staff & Admin
            </button>
          )}
          <button 
            onClick={() => setActiveTab('ai')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${activeTab === 'ai' ? 'bg-teal-500 text-slate-950 shadow-lg shadow-teal-500/20 font-semibold' : 'text-slate-300 hover:bg-slate-800'}`}>
            <Sparkles className="w-5 h-5" /> AI Clinical Assistant
          </button>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          {/* TAB 1: POS REGISTER */}
          {activeTab === 'pos' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Product Catalog */}
              <div className="lg:col-span-7 flex flex-col space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input 
                      type="text"
                      placeholder="Search medicines by name or batch number..."
                      value={posSearch}
                      onChange={e => setPosSearch(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                  <select 
                    value={posCategory}
                    onChange={e => setPosCategory(e.target.value)}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-teal-500">
                    <option value="All">All Categories</option>
                    <option value="Prescription">Prescription</option>
                    <option value="OTC">OTC Medicines</option>
                    <option value="Vitamins">Vitamins</option>
                    <option value="First Aid">First Aid</option>
                    <option value="Medical Equipment">Medical Equipment</option>
                  </select>
                </div>

                {/* Medicines Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {medicines
                    .filter(m => posCategory === 'All' || m.category === posCategory)
                    .filter(m => m.name.toLowerCase().includes(posSearch.toLowerCase()) || m.batchNumber.toLowerCase().includes(posSearch.toLowerCase()))
                    .map(med => {
                      const isLow = med.stock <= med.minStock;
                      const isOut = med.stock === 0;
                      return (
                        <div 
                          key={med.id}
                          onClick={() => addToCart(med)}
                          className={`bg-slate-900 border rounded-2xl p-4 flex flex-col justify-between cursor-pointer transition transform hover:-translate-y-0.5 hover:shadow-lg ${isOut ? 'border-red-500/40 opacity-60' : isLow ? 'border-amber-500/40 hover:border-amber-500' : 'border-slate-800 hover:border-teal-500'}`}>
                          <div>
                            <div className="flex justify-between items-start mb-2">
                              <span className="text-xs bg-slate-800 text-teal-400 px-2 py-0.5 rounded-full font-medium">
                                {med.category}
                              </span>
                              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isOut ? 'bg-red-500/20 text-red-400' : isLow ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                                {isOut ? 'Out of Stock' : `${med.stock} in stock`}
                              </span>
                            </div>
                            <h3 className="font-semibold text-white text-sm mb-1 line-clamp-1">{med.name}</h3>
                            <p className="text-xs text-slate-400 line-clamp-2 mb-3">{med.description}</p>
                          </div>
                          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                            <span className="font-bold text-teal-400 text-base">${med.sellPrice.toFixed(2)}</span>
                            <button 
                              disabled={isOut}
                              className="bg-teal-500/20 hover:bg-teal-500 hover:text-slate-950 text-teal-300 p-2 rounded-xl transition text-xs font-medium flex items-center gap-1">
                              <Plus className="w-4 h-4" /> Add
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Right: POS Cart & Checkout */}
              <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between shadow-xl">
                <div>
                  <div className="flex justify-between items-center pb-3 border-b border-slate-800 mb-4">
                    <h2 className="font-bold text-white flex items-center gap-2">
                      <ShoppingCart className="w-5 h-5 text-teal-400" /> Current Order
                    </h2>
                    <span className="text-xs bg-teal-500/20 text-teal-400 px-2.5 py-1 rounded-full font-semibold">
                      {cart.reduce((sum, i) => sum + i.quantity, 0)} items
                    </span>
                  </div>

                  {/* Customer Selector */}
                  <div className="mb-4">
                    <label className="block text-xs font-medium text-slate-400 mb-1">Customer / Patient</label>
                    <select 
                      value={selectedCustomer}
                      onChange={e => setSelectedCustomer(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500">
                      <option value="Walk-in Customer">Walk-in Customer</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.name}>{c.name} ({c.phone})</option>
                      ))}
                    </select>
                  </div>

                  {/* Cart Items List */}
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1 mb-4">
                    {cart.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <ShoppingCart className="w-12 h-12 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">Cart is empty. Select medicines from catalog.</p>
                      </div>
                    ) : (
                      cart.map(item => (
                        <div key={item.medicine.id} className="bg-slate-800/70 border border-slate-700/60 rounded-xl p-3 flex items-center justify-between">
                          <div className="flex-1 pr-2">
                            <h4 className="font-medium text-white text-xs">{item.medicine.name}</h4>
                            <p className="text-xs text-teal-400">${item.medicine.sellPrice.toFixed(2)} each</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => updateCartQty(item.medicine.id, -1)}
                              className="w-6 h-6 bg-slate-700 hover:bg-slate-600 rounded-lg flex items-center justify-center text-xs font-bold">-</button>
                            <span className="text-xs font-bold w-6 text-center">{item.quantity}</span>
                            <button 
                              onClick={() => updateCartQty(item.medicine.id, 1)}
                              className="w-6 h-6 bg-slate-700 hover:bg-slate-600 rounded-lg flex items-center justify-center text-xs font-bold">+</button>
                            <button 
                              onClick={() => removeFromCart(item.medicine.id)}
                              className="p-1 text-red-400 hover:text-red-300 ml-1">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Checkout Summary & Payment */}
                <div className="space-y-3 pt-3 border-t border-slate-800">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Subtotal</span>
                    <span>${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-slate-400">
                    <span>Discount (%)</span>
                    <input 
                      type="number" 
                      min="0" max="100"
                      value={discountPercent} 
                      onChange={e => setDiscountPercent(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                      className="w-16 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-right text-white text-xs"
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>VAT Tax (5%)</span>
                    <span>${taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-slate-800">
                    <span>Grand Total</span>
                    <span className="text-teal-400 text-lg">${grandTotal.toFixed(2)}</span>
                  </div>

                  {/* Payment Method */}
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1">Payment Method</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Cash', 'Card', 'HMO Insurance', 'Mobile Money'] as const).map(m => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`py-2 px-3 rounded-xl text-xs font-medium border transition ${paymentMethod === m ? 'bg-teal-500 text-slate-950 border-teal-500 font-bold' : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'}`}>
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod === 'Cash' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1">Amount Tendered ($)</label>
                      <input 
                        type="number"
                        placeholder={grandTotal.toFixed(2)}
                        value={amountPaid}
                        onChange={e => setAmountPaid(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-teal-500"
                      />
                      {amountPaid && parseFloat(amountPaid) >= grandTotal && (
                        <p className="text-xs text-emerald-400 mt-1 font-medium">
                          Change: ${(parseFloat(amountPaid) - grandTotal).toFixed(2)}
                        </p>
                      )}
                    </div>
                  )}

                  <button 
                    disabled={cart.length === 0}
                    onClick={handleCheckout}
                    className="w-full bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl transition shadow-lg shadow-teal-500/20 text-sm">
                    Complete Sale & Print Receipt
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: INVENTORY & STOCK */}
          {activeTab === 'inventory' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Pharmacy Inventory Management</h2>
                  <p className="text-xs text-slate-400">Track medicines, batch numbers, stock levels, and expiration dates.</p>
                </div>
                <button 
                  onClick={() => { setEditingMedicine(null); setMedForm({ name: '', category: 'OTC', batchNumber: '', expiryDate: '', buyPrice: 0, sellPrice: 0, stock: 0, minStock: 10, supplier: '', description: '' }); setMedicineModalOpen(true); }}
                  className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-teal-500/20">
                  <Plus className="w-4 h-4" /> Add New Medicine
                </button>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input 
                    type="text"
                    placeholder="Search by medicine name, batch number, or supplier..."
                    value={inventorySearch}
                    onChange={e => setInventorySearch(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <select 
                  value={inventoryCategoryFilter}
                  onChange={e => setInventoryCategoryFilter(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-teal-500">
                  <option value="All">All Categories</option>
                  <option value="Prescription">Prescription</option>
                  <option value="OTC">OTC Medicines</option>
                  <option value="Vitamins">Vitamins</option>
                  <option value="First Aid">First Aid</option>
                  <option value="Medical Equipment">Medical Equipment</option>
                </select>
              </div>

              {/* Inventory Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-800/80 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-700">
                        <th className="p-3">Medicine Name</th>
                        <th className="p-3">Category</th>
                        <th className="p-3">Batch #</th>
                        <th className="p-3">Expiry Date</th>
                        <th className="p-3">Cost / Sell</th>
                        <th className="p-3">Stock Level</th>
                        <th className="p-3">Supplier</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {medicines
                        .filter(m => inventoryCategoryFilter === 'All' || m.category === inventoryCategoryFilter)
                        .filter(m => m.name.toLowerCase().includes(inventorySearch.toLowerCase()) || m.batchNumber.toLowerCase().includes(inventorySearch.toLowerCase()) || m.supplier.toLowerCase().includes(inventorySearch.toLowerCase()))
                        .map(med => {
                          const isExpired = new Date(med.expiryDate) < new Date();
                          const isLow = med.stock <= med.minStock;
                          return (
                            <tr key={med.id} className="hover:bg-slate-800/50 transition">
                              <td className="p-3 font-semibold text-white">
                                {med.name}
                                <p className="text-xs text-slate-400 font-normal line-clamp-1">{med.description}</p>
                              </td>
                              <td className="p-3">
                                <span className="text-xs bg-slate-800 text-teal-400 px-2 py-0.5 rounded-full">
                                  {med.category}
                                </span>
                              </td>
                              <td className="p-3 text-xs text-slate-300 font-mono">{med.batchNumber}</td>
                              <td className="p-3 text-xs">
                                <span className={`font-medium ${isExpired ? 'text-red-400 font-bold' : 'text-slate-300'}`}>
                                  {med.expiryDate} {isExpired && '(Expired)'}
                                </span>
                              </td>
                              <td className="p-3 text-xs">
                                <span className="text-slate-400">${med.buyPrice.toFixed(2)}</span> / <span className="text-teal-400 font-bold">${med.sellPrice.toFixed(2)}</span>
                              </td>
                              <td className="p-3">
                                <span className={`text-xs px-2 py-1 rounded-full font-bold ${med.stock === 0 ? 'bg-red-500/20 text-red-400' : isLow ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                                  {med.stock} units {isLow && '(Low)'}
                                </span>
                              </td>
                              <td className="p-3 text-xs text-slate-400">{med.supplier}</td>
                              <td className="p-3 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button 
                                    onClick={() => { setEditingMedicine(med); setMedForm({ name: med.name, category: med.category, batchNumber: med.batchNumber, expiryDate: med.expiryDate, buyPrice: med.buyPrice, sellPrice: med.sellPrice, stock: med.stock, minStock: med.minStock, supplier: med.supplier, description: med.description }); setMedicineModalOpen(true); }}
                                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-teal-400 rounded-lg transition" title="Edit">
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteMedicine(med.id)}
                                    className="p-1.5 bg-slate-800 hover:bg-red-500/20 text-red-400 rounded-lg transition" title="Delete">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRESCRIPTIONS */}
          {activeTab === 'prescriptions' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-white">Prescription Management</h2>
                  <p className="text-xs text-slate-400">Verify doctor prescriptions and dispense medications.</p>
                </div>
                <button 
                  onClick={() => setRxModalOpen(true)}
                  className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-teal-500/20">
                  <Plus className="w-4 h-4" /> New Prescription Entry
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptions.map(rx => (
                  <div key={rx.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <span className="text-xs bg-teal-500/20 text-teal-400 px-2.5 py-0.5 rounded-full font-medium">
                            Rx #{rx.id.slice(0, 6)}
                          </span>
                          <h3 className="text-base font-bold text-white mt-1">{rx.patientName}</h3>
                        </div>
                        <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${rx.status === 'dispensed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                          {rx.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mb-2"><strong className="text-slate-300">Doctor:</strong> {rx.doctorName}</p>
                      <p className="text-xs text-slate-400 mb-4"><strong className="text-slate-300">Diagnosis:</strong> {rx.diagnosis}</p>

                      <div className="bg-slate-800/80 rounded-xl p-3 mb-4 space-y-2">
                        <p className="text-xs font-semibold text-teal-400 uppercase tracking-wider">Prescribed Meds</p>
                        {rx.medicines.map((m, idx) => (
                          <div key={idx} className="flex justify-between text-xs text-white">
                            <span>{m.name} (Qty: {m.quantity})</span>
                            <span className="text-slate-400">{m.dosage}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-slate-800">
                      <span className="text-xs text-slate-500">Issued: {rx.issuedDate}</span>
                      {rx.status === 'pending' ? (
                        <button 
                          onClick={() => handleDispenseRx(rx)}
                          className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs transition shadow">
                          Dispense & Deduct Stock
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-400 font-medium">Dispensed by {rx.dispensedBy}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: CUSTOMERS */}
          {activeTab === 'customers' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-white">Patient & Customer Directory</h2>
                  <p className="text-xs text-slate-400">Manage patient profiles, contact info, and loyalty rewards.</p>
                </div>
                <button 
                  onClick={() => setCustModalOpen(true)}
                  className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-teal-500/20">
                  <Plus className="w-4 h-4" /> Add Patient
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {customers.map(c => (
                  <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-teal-500/20 text-teal-400 rounded-full flex items-center justify-center font-bold">
                        {c.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">{c.name}</h3>
                        <p className="text-xs text-teal-400">{c.loyaltyPoints} Loyalty Points</p>
                      </div>
                    </div>
                    <div className="space-y-1 text-xs text-slate-400">
                      <p><strong>Phone:</strong> {c.phone}</p>
                      <p><strong>Email:</strong> {c.email}</p>
                      <p><strong>Address:</strong> {c.address}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: REPORTS & ANALYTICS */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white">Sales & Financial Reports</h2>
                <p className="text-xs text-slate-400">Revenue analytics, daily shift closeouts, and transaction logs.</p>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                  <p className="text-xs text-slate-400 font-medium mb-1">Total Revenue</p>
                  <p className="text-2xl font-bold text-teal-400">${totalRevenue.toFixed(2)}</p>
                  <p className="text-xs text-emerald-400 mt-2 flex items-center gap-1">
                    <ArrowUpRight className="w-3.5 h-3.5" /> +14.2% from last week
                  </p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                  <p className="text-xs text-slate-400 font-medium mb-1">Total Orders</p>
                  <p className="text-2xl font-bold text-white">{transactions.length}</p>
                  <p className="text-xs text-teal-400 mt-2">Successful transactions</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                  <p className="text-xs text-slate-400 font-medium mb-1">Low Stock Items</p>
                  <p className="text-2xl font-bold text-amber-400">{lowStockCount}</p>
                  <p className="text-xs text-amber-400 mt-2">Requires reordering</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                  <p className="text-xs text-slate-400 font-medium mb-1">Expired / Near Expiry</p>
                  <p className="text-2xl font-bold text-red-400">{expiredCount + nearExpiryCount}</p>
                  <p className="text-xs text-red-400 mt-2">Action required</p>
                </div>
              </div>

              {/* Transactions History */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-4 border-b border-slate-800">
                  <h3 className="font-bold text-white text-sm">Recent POS Transactions</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-800/80 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-700">
                        <th className="p-3">Tx ID</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Cashier</th>
                        <th className="p-3">Payment</th>
                        <th className="p-3">Total</th>
                        <th className="p-3">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {transactions.map(tx => (
                        <tr key={tx.id} className="hover:bg-slate-800/50 transition">
                          <td className="p-3 font-mono text-xs text-teal-400">#{tx.id.slice(0, 8)}</td>
                          <td className="p-3 text-white text-xs">{tx.customerName}</td>
                          <td className="p-3 text-slate-300 text-xs">{tx.cashierName}</td>
                          <td className="p-3">
                            <span className="text-xs bg-slate-800 text-teal-300 px-2 py-0.5 rounded-full">
                              {tx.paymentMethod}
                            </span>
                          </td>
                          <td className="p-3 font-bold text-teal-400 text-xs">${tx.total.toFixed(2)}</td>
                          <td className="p-3 text-slate-400 text-xs">{new Date(tx.createdAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: STAFF & ADMIN */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-white">Staff & Admin Panel</h2>
                <p className="text-xs text-slate-400">Manage pharmacy staff users, permissions, and security settings.</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-4 border-b border-slate-800">
                  <h3 className="font-bold text-white text-sm">Registered Staff Users</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-800/80 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-700">
                        <th className="p-3">Name</th>
                        <th className="p-3">Email</th>
                        <th className="p-3">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {usersList.map(u => (
                        <tr key={u.uid} className="hover:bg-slate-800/50 transition">
                          <td className="p-3 font-semibold text-white text-xs">{u.name}</td>
                          <td className="p-3 text-slate-300 text-xs">{u.email}</td>
                          <td className="p-3">
                            <span className="text-xs bg-teal-500/20 text-teal-400 px-2.5 py-0.5 rounded-full uppercase font-bold">
                              {u.role}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: AI CLINICAL & INVENTORY ADVISOR */}
          {activeTab === 'ai' && (
            <div className="space-y-6 max-w-3xl mx-auto">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-teal-400" /> St Nicolas AI Clinical Advisor
                </h2>
                <p className="text-xs text-slate-400">Ask Gemini clinical questions, drug interactions, or inventory restocking recommendations.</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Clinical / Inventory Inquiry</label>
                  <textarea 
                    rows={3}
                    placeholder="e.g. What are the common side effects and adult dosage for Amoxicillin? Or which low-stock medicines should we reorder first?"
                    value={aiPrompt}
                    onChange={e => setAiPrompt(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
                <button 
                  onClick={handleAskAI}
                  disabled={aiLoading}
                  className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-xs transition shadow-lg shadow-teal-500/20 flex items-center gap-2">
                  {aiLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Ask AI Advisor
                </button>

                {aiResponse && (
                  <div className="mt-6 bg-slate-800/80 border border-teal-500/30 rounded-xl p-4 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                    <p className="text-xs font-bold text-teal-400 uppercase tracking-wider mb-2">AI Expert Response</p>
                    {aiResponse}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODALS */}

      {/* Medicine Add/Edit Modal */}
      {medicineModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <h3 className="font-bold text-white text-lg mb-4">{editingMedicine ? 'Edit Medicine' : 'Add New Medicine'}</h3>
            <form onSubmit={handleSaveMedicine} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Medicine Name</label>
                  <input 
                    type="text" 
                    required
                    value={medForm.name} 
                    onChange={e => setMedForm({ ...medForm, name: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Category</label>
                  <select 
                    value={medForm.category} 
                    onChange={e => setMedForm({ ...medForm, category: e.target.value as any })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs">
                    <option value="Prescription">Prescription</option>
                    <option value="OTC">OTC Medicines</option>
                    <option value="Vitamins">Vitamins</option>
                    <option value="First Aid">First Aid</option>
                    <option value="Medical Equipment">Medical Equipment</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Batch Number</label>
                  <input 
                    type="text" 
                    required
                    value={medForm.batchNumber} 
                    onChange={e => setMedForm({ ...medForm, batchNumber: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Expiry Date</label>
                  <input 
                    type="date" 
                    required
                    value={medForm.expiryDate} 
                    onChange={e => setMedForm({ ...medForm, expiryDate: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Buy Price ($)</label>
                  <input 
                    type="number" step="0.01" 
                    required
                    value={medForm.buyPrice} 
                    onChange={e => setMedForm({ ...medForm, buyPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Sell Price ($)</label>
                  <input 
                    type="number" step="0.01" 
                    required
                    value={medForm.sellPrice} 
                    onChange={e => setMedForm({ ...medForm, sellPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Stock Count</label>
                  <input 
                    type="number" 
                    required
                    value={medForm.stock} 
                    onChange={e => setMedForm({ ...medForm, stock: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Min Stock Threshold</label>
                  <input 
                    type="number" 
                    required
                    value={medForm.minStock} 
                    onChange={e => setMedForm({ ...medForm, minStock: parseInt(e.target.value) || 0 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Supplier</label>
                <input 
                  type="text" 
                  required
                  value={medForm.supplier} 
                  onChange={e => setMedForm({ ...medForm, supplier: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Description / Dosage Notes</label>
                <textarea 
                  rows={2}
                  value={medForm.description} 
                  onChange={e => setMedForm({ ...medForm, description: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" 
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  onClick={() => setMedicineModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs">
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl text-xs">
                  Save Medicine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Prescription Add Modal */}
      {rxModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="font-bold text-white text-lg mb-4">New Doctor Prescription</h3>
            <form onSubmit={handleSavePrescription} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Patient Name</label>
                <input 
                  type="text" required
                  value={rxForm.patientName} onChange={e => setRxForm({ ...rxForm, patientName: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Doctor Name</label>
                <input 
                  type="text" required
                  value={rxForm.doctorName} onChange={e => setRxForm({ ...rxForm, doctorName: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Diagnosis / Notes</label>
                <input 
                  type="text" required
                  value={rxForm.diagnosis} onChange={e => setRxForm({ ...rxForm, diagnosis: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Medicine Name</label>
                <input 
                  type="text" required
                  value={rxForm.medicineName} onChange={e => setRxForm({ ...rxForm, medicineName: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Quantity</label>
                  <input 
                    type="number" required min="1"
                    value={rxForm.quantity} onChange={e => setRxForm({ ...rxForm, quantity: parseInt(e.target.value) || 1 })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Dosage Instructions</label>
                  <input 
                    type="text" required placeholder="1 pill daily"
                    value={rxForm.dosage} onChange={e => setRxForm({ ...rxForm, dosage: e.target.value })}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setRxModalOpen(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-teal-500 font-bold text-slate-950 rounded-xl text-xs">Save Prescription</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Add Modal */}
      {custModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="font-bold text-white text-lg mb-4">Add New Patient / Customer</h3>
            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Full Name</label>
                <input type="text" required value={custForm.name} onChange={e => setCustForm({ ...custForm, name: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Phone Number</label>
                <input type="text" required value={custForm.phone} onChange={e => setCustForm({ ...custForm, phone: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Email</label>
                <input type="email" required value={custForm.email} onChange={e => setCustForm({ ...custForm, email: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Address</label>
                <input type="text" required value={custForm.address} onChange={e => setCustForm({ ...custForm, address: e.target.value })} className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2 text-white text-xs" />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button type="button" onClick={() => setCustModalOpen(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-teal-500 font-bold text-slate-950 rounded-xl text-xs">Save Patient</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptModalTx && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <button 
              onClick={() => setReceiptModalTx(null)}
              className="absolute top-4 right-4 p-1 rounded-full bg-slate-100 hover:bg-slate-200">
              <X className="w-5 h-5" />
            </button>
            <div className="text-center pb-4 border-b border-dashed border-slate-300">
              <div className="w-10 h-10 bg-teal-600 text-white rounded-xl flex items-center justify-center mx-auto mb-2">
                <Pill className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-lg">St Nicolas Pharmacy</h3>
              <p className="text-xs text-slate-500">Official POS Sales Receipt</p>
              <p className="text-xs text-slate-500 mt-1">{new Date(receiptModalTx.createdAt).toLocaleString()}</p>
            </div>

            <div className="py-3 text-xs space-y-1 border-b border-dashed border-slate-300">
              <p><strong>Tx ID:</strong> #{receiptModalTx.id}</p>
              <p><strong>Customer:</strong> {receiptModalTx.customerName}</p>
              <p><strong>Cashier:</strong> {receiptModalTx.cashierName}</p>
              <p><strong>Payment Method:</strong> {receiptModalTx.paymentMethod}</p>
            </div>

            <div className="py-3 space-y-2 max-h-48 overflow-y-auto">
              {receiptModalTx.items.map((it, idx) => (
                <div key={idx} className="flex justify-between text-xs">
                  <span>{it.name} x{it.quantity}</span>
                  <span className="font-semibold">${(it.price * it.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-dashed border-slate-300 space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${receiptModalTx.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-${receiptModalTx.discount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax (5%)</span>
                <span>${receiptModalTx.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200">
                <span>Total Paid</span>
                <span className="text-teal-600">${receiptModalTx.total.toFixed(2)}</span>
              </div>
            </div>

            <div className="text-center pt-6">
              <p className="text-xs font-medium text-slate-600">Thank you for trusting St Nicolas Pharmacy!</p>
              <p className="text-[10px] text-slate-400 mt-1">Get well soon.</p>
              <button 
                onClick={() => { window.print(); }}
                className="mt-4 bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-2 mx-auto">
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
