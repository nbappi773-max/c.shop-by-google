import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  deleteDoc,
  where,
  increment,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityLog,
  Customer,
  FeatureUsage,
  GlobalSettings,
  Job,
  JobStatus,
  Notice,
  PaymentMethod,
  PaymentSubmission,
  Plan,
  ServiceItem,
  Shop,
  ShopTemplate,
  SystemTemplate,
  ToolRegistryEntry,
  UserAccount,
  WorkOutput,
} from '../types/cshop';
import {
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PLANS,
  DEFAULT_SYSTEM_TEMPLATES,
  DEFAULT_TOOLS,
  STARTER_SERVICES,
} from './seedDefaults';

export const ADMIN_EMAIL = 'nbappi773@gmail.com';

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function tsToMillis(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return Number((val as { seconds: number }).seconds) * 1000;
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export async function bootstrapPlatformDefaultsIfAdmin(user: User) {
  if (user.email !== ADMIN_EMAIL) return;
  try {
    const adminRef = doc(db, 'admins', user.uid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, { email: user.email, createdAt: serverTimestamp() });
    }

    const settingsRef = doc(db, 'settings', 'global');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_GLOBAL_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }

    const plansSnap = await getDocs(query(collection(db, 'plans'), limit(1)));
    if (plansSnap.empty) {
      for (const p of DEFAULT_PLANS) {
        await setDoc(doc(db, 'plans', p.id), { ...p, updatedAt: serverTimestamp() });
      }
    }

    const methodsSnap = await getDocs(query(collection(db, 'paymentMethods'), limit(1)));
    if (methodsSnap.empty) {
      for (const m of DEFAULT_PAYMENT_METHODS) {
        await setDoc(doc(db, 'paymentMethods', m.id), { ...m, updatedAt: serverTimestamp() });
      }
    }

    const toolsSnap = await getDocs(query(collection(db, 'tools'), limit(1)));
    if (toolsSnap.empty) {
      for (const tool of DEFAULT_TOOLS) {
        await setDoc(doc(db, 'tools', tool.key), { ...tool, updatedAt: serverTimestamp() });
      }
    }

    const tplSnap = await getDocs(query(collection(db, 'systemTemplates'), limit(1)));
    if (tplSnap.empty) {
      for (const tpl of DEFAULT_SYSTEM_TEMPLATES) {
        await setDoc(doc(db, 'systemTemplates', tpl.id), { ...tpl, updatedAt: serverTimestamp() });
      }
    }
  } catch (err) {
    console.warn('Platform default bootstrap skipped or partial:', err);
  }
}

export interface ManualSignupProfile {
  name?: string;
  shopName?: string;
  mobile?: string;
}

let pendingManualSignupProfile: ManualSignupProfile | null = null;

export function setPendingManualSignupProfile(profile: ManualSignupProfile | null) {
  pendingManualSignupProfile = profile;
}

export async function ensureUserAndShop(authUser: User): Promise<{
  account: UserAccount;
  shop: Shop | null;
}> {
  const userPath = `users/${authUser.uid}`;
  let account: UserAccount | null = null;
  const signupMeta = pendingManualSignupProfile;
  pendingManualSignupProfile = null;

  try {
    const snap = await getDoc(doc(db, 'users', authUser.uid));
    if (snap.exists()) {
      account = snap.data() as UserAccount;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const isSuperAdmin = authUser.email === ADMIN_EMAIL && authUser.emailVerified;

  if (!account) {
    // Check if invited as staff in any shop (only for verified email logins)
    let staffShopId = '';
    if (!isSuperAdmin && authUser.email && authUser.emailVerified) {
      try {
        const staffQuery = query(
          collection(db, 'shops'),
          where('staffEmails', 'array-contains', authUser.email),
          limit(1)
        );
        const staffSnap = await getDocs(staffQuery);
        if (!staffSnap.empty) {
          staffShopId = staffSnap.docs[0].id;
        }
      } catch {
        // Ignore if index/permissions don't match
      }
    }

    const newShopId = isSuperAdmin ? undefined : staffShopId || makeId('shop');
    const role = isSuperAdmin ? 'super_admin' : staffShopId ? 'staff' : 'shop_owner';
    const resolvedName = (
      signupMeta?.name?.trim() ||
      authUser.displayName ||
      authUser.email?.split('@')[0] ||
      'Studio Owner'
    ).slice(0, 120);
    const resolvedMobile = (signupMeta?.mobile?.trim() || '').slice(0, 30);

    const newUser: Record<string, unknown> = {
      uid: authUser.uid,
      role,
      name: resolvedName,
      email: (authUser.email || '').slice(0, 180),
      mobile: resolvedMobile,
      photoUrl: authUser.photoURL || '',
      themePreference: 'system',
      language: 'en',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (newShopId) {
      newUser.shopId = newShopId;
    }

    try {
      await setDoc(doc(db, 'users', authUser.uid), newUser);
      account = newUser as unknown as UserAccount;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    if (newShopId && role === 'shop_owner') {
      const trialDays = DEFAULT_GLOBAL_SETTINGS.trialDays;
      const trialEnd = Timestamp.fromDate(new Date(Date.now() + trialDays * 86400000));
      const resolvedShopName = (
        signupMeta?.shopName?.trim() || `${resolvedName}'s Studio`
      ).slice(0, 140);
      const newShop = {
        id: newShopId,
        ownerId: authUser.uid,
        name: resolvedShopName,
        address: 'Dhaka, Bangladesh',
        phone: resolvedMobile,
        status: 'active',
        planId: 'pro',
        subscriptionStatus: 'trial',
        trialEndsAt: trialEnd,
        storageUsedBytes: 0,
        staffEmails: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'shops', newShopId), newShop);
        // Seed starter services
        for (let i = 0; i < STARTER_SERVICES.length; i++) {
          const svc = STARTER_SERVICES[i];
          const sid = makeId('svc');
          await setDoc(doc(db, `shops/${newShopId}/services`, sid), {
            id: sid,
            shopId: newShopId,
            ...svc,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return { account, shop: newShop as unknown as Shop };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `shops/${newShopId}`);
      }
    }
  }

  if (isSuperAdmin) {
    await bootstrapPlatformDefaultsIfAdmin(authUser);
  }

  let shop: Shop | null = null;
  if (account?.shopId) {
    try {
      const shopSnap = await getDoc(doc(db, 'shops', account.shopId));
      if (shopSnap.exists()) {
        shop = shopSnap.data() as Shop;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `shops/${account.shopId}`);
    }
  }

  return { account: account!, shop };
}

export async function fetchPublicPlatformConfig(): Promise<{
  plans: Plan[];
  settings: GlobalSettings;
}> {
  let plans = DEFAULT_PLANS;
  let settings = DEFAULT_GLOBAL_SETTINGS;

  try {
    const snap = await getDocs(query(collection(db, 'plans'), orderBy('displayOrder', 'asc'), limit(10)));
    if (!snap.empty) {
      plans = snap.docs.map((d) => d.data() as Plan);
    }
  } catch {
    // Fallback to defaults if unseeded
  }

  try {
    const sSnap = await getDoc(doc(db, 'settings', 'global'));
    if (sSnap.exists()) {
      settings = sSnap.data() as GlobalSettings;
    }
  } catch {
    // Fallback to defaults
  }

  return { plans, settings };
}

export async function fetchSignedInPlatformData(): Promise<{
  tools: ToolRegistryEntry[];
  paymentMethods: PaymentMethod[];
  systemTemplates: SystemTemplate[];
}> {
  let tools = DEFAULT_TOOLS;
  let paymentMethods = DEFAULT_PAYMENT_METHODS;
  let systemTemplates = DEFAULT_SYSTEM_TEMPLATES;

  try {
    const tSnap = await getDocs(query(collection(db, 'tools'), orderBy('displayOrder', 'asc'), limit(50)));
    if (!tSnap.empty) tools = tSnap.docs.map((d) => d.data() as ToolRegistryEntry);
  } catch {
    // Use defaults
  }

  try {
    const pmSnap = await getDocs(
      query(collection(db, 'paymentMethods'), orderBy('displayOrder', 'asc'), limit(10))
    );
    if (!pmSnap.empty) paymentMethods = pmSnap.docs.map((d) => d.data() as PaymentMethod);
  } catch {
    // Use defaults
  }

  try {
    const stSnap = await getDocs(
      query(collection(db, 'systemTemplates'), orderBy('displayOrder', 'asc'), limit(60))
    );
    if (!stSnap.empty) systemTemplates = stSnap.docs.map((d) => d.data() as SystemTemplate);
  } catch {
    // Use defaults
  }

  return { tools, paymentMethods, systemTemplates };
}

export async function loadShopWorkspaceData(shopId: string): Promise<{
  customers: Customer[];
  services: ServiceItem[];
  jobs: Job[];
  workOutputs: WorkOutput[];
  shopTemplates: ShopTemplate[];
  featureUsage: Record<string, number>;
}> {
  const [custSnap, svcSnap, jobSnap, outSnap, tplSnap, usageSnap] = await Promise.all([
    getDocs(query(collection(db, `shops/${shopId}/customers`), orderBy('updatedAt', 'desc'), limit(150))),
    getDocs(query(collection(db, `shops/${shopId}/services`), orderBy('name', 'asc'), limit(100))),
    getDocs(query(collection(db, `shops/${shopId}/jobs`), orderBy('createdAt', 'desc'), limit(150))),
    getDocs(query(collection(db, `shops/${shopId}/workOutputs`), orderBy('createdAt', 'desc'), limit(150))),
    getDocs(query(collection(db, `shops/${shopId}/shopTemplates`), orderBy('updatedAt', 'desc'), limit(60))),
    getDocs(query(collection(db, `shops/${shopId}/featureUsage`), limit(60))),
  ]);

  const usageMap: Record<string, number> = {};
  usageSnap.docs.forEach((d) => {
    const data = d.data() as FeatureUsage;
    usageMap[data.toolKey] = data.count;
  });

  return {
    customers: custSnap.docs.map((d) => d.data() as Customer),
    services: svcSnap.docs.map((d) => d.data() as ServiceItem),
    jobs: jobSnap.docs.map((d) => d.data() as Job),
    workOutputs: outSnap.docs.map((d) => d.data() as WorkOutput),
    shopTemplates: tplSnap.docs.map((d) => d.data() as ShopTemplate),
    featureUsage: usageMap,
  };
}

export async function saveUserPreferences(
  uid: string,
  updates: Partial<Pick<UserAccount, 'name' | 'mobile' | 'themePreference' | 'language'>>
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createOrUpdateCustomer(
  shopId: string,
  ownerId: string,
  customer: Partial<Customer> & { id?: string; name: string; mobile: string }
): Promise<Customer> {
  const id = customer.id || makeId('cust');
  const path = `shops/${shopId}/customers/${id}`;
  try {
    if (customer.id) {
      const payload = {
        name: customer.name,
        mobile: customer.mobile,
        address: customer.address || '',
        note: customer.note || '',
        totalDue: customer.totalDue ?? 0,
        lastJobTitle: customer.lastJobTitle || '',
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, `shops/${shopId}/customers`, id), payload);
      return { ...(customer as Customer), ...payload, id, shopId, ownerId };
    }
    const payload = {
      id,
      shopId,
      ownerId,
      name: customer.name,
      mobile: customer.mobile,
      address: customer.address || '',
      note: customer.note || '',
      totalDue: customer.totalDue ?? 0,
      lastJobTitle: customer.lastJobTitle || '',
      lastVisitAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, `shops/${shopId}/customers`, id), payload);
    return payload as unknown as Customer;
  } catch (err) {
    handleFirestoreError(err, customer.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCustomer(shopId: string, customerId: string) {
  const path = `shops/${shopId}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, `shops/${shopId}/customers`, customerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveServiceItem(
  shopId: string,
  svc: Partial<ServiceItem> & { name: string; unit: string; defaultPrice: number; active: boolean }
): Promise<ServiceItem> {
  const id = svc.id || makeId('svc');
  const path = `shops/${shopId}/services/${id}`;
  try {
    if (svc.id) {
      await updateDoc(doc(db, `shops/${shopId}/services`, id), {
        name: svc.name,
        unit: svc.unit,
        defaultPrice: svc.defaultPrice,
        active: svc.active,
        updatedAt: serverTimestamp(),
      });
      return { ...(svc as ServiceItem), id, shopId };
    }
    const payload = {
      id,
      shopId,
      name: svc.name,
      unit: svc.unit,
      defaultPrice: svc.defaultPrice,
      active: svc.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, `shops/${shopId}/services`, id), payload);
    return payload as unknown as ServiceItem;
  } catch (err) {
    handleFirestoreError(err, svc.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function createJobRecord(
  shopId: string,
  userId: string,
  jobInput: Omit<Job, 'id' | 'shopId' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<Job> {
  const id = makeId('job');
  const path = `shops/${shopId}/jobs/${id}`;
  try {
    const payload = {
      ...jobInput,
      id,
      shopId,
      createdBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, `shops/${shopId}/jobs`, id), payload);

    // Update customer's last job and due balance
    const custRef = doc(db, `shops/${shopId}/customers`, jobInput.customerId);
    const custSnap = await getDoc(custRef);
    if (custSnap.exists()) {
      const currDue = (custSnap.data().totalDue as number) || 0;
      await updateDoc(custRef, {
        totalDue: Math.max(0, currDue + jobInput.due),
        lastJobTitle: jobInput.items[0]?.name || jobInput.jobNumber,
        lastVisitAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return payload as unknown as Job;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateJobStatusAndPayment(
  shopId: string,
  job: Job,
  nextStatus: JobStatus,
  newPaid?: number
) {
  const path = `shops/${shopId}/jobs/${job.id}`;
  try {
    const paid = newPaid !== undefined ? newPaid : job.paid;
    const due = Math.max(0, job.total - paid);
    const updates: Record<string, unknown> = {
      status: nextStatus,
      paid,
      due,
      updatedAt: serverTimestamp(),
    };
    if (nextStatus === 'delivered') {
      updates.deliveredAt = serverTimestamp();
    }
    await updateDoc(doc(db, `shops/${shopId}/jobs`, job.id), updates);

    if (newPaid !== undefined && newPaid !== job.paid) {
      const deltaDue = due - job.due;
      const custRef = doc(db, `shops/${shopId}/customers`, job.customerId);
      const custSnap = await getDoc(custRef);
      if (custSnap.exists()) {
        const currDue = (custSnap.data().totalDue as number) || 0;
        await updateDoc(custRef, {
          totalDue: Math.max(0, currDue + deltaDue),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordWorkOutputAndUsage(
  shopId: string,
  userId: string,
  output: Omit<WorkOutput, 'id' | 'shopId' | 'createdBy' | 'createdAt'>,
  countTrialUse = true
): Promise<WorkOutput> {
  const id = makeId('out');
  const outPath = `shops/${shopId}/workOutputs/${id}`;
  try {
    const trimmedPreview =
      output.previewDataUrl && output.previewDataUrl.length <= 340000
        ? output.previewDataUrl
        : undefined;

    const payload: Record<string, unknown> = {
      id,
      shopId,
      toolKey: output.toolKey,
      category: output.category,
      title: output.title.slice(0, 150),
      sizeBytes: Math.max(0, Math.round(output.sizeBytes)),
      createdBy: userId,
      createdAt: serverTimestamp(),
    };
    if (output.customerId) payload.customerId = output.customerId;
    if (output.jobId) payload.jobId = output.jobId;
    if (output.fileName) payload.fileName = output.fileName.slice(0, 150);
    if (output.mimeType) payload.mimeType = output.mimeType;
    if (trimmedPreview) payload.previewDataUrl = trimmedPreview;
    if (output.textPayload) payload.textPayload = output.textPayload.slice(0, 95000);
    if (output.metadata) payload.metadata = output.metadata;

    await setDoc(doc(db, `shops/${shopId}/workOutputs`, id), payload);

    // Increment storage usage on shop doc
    if (output.sizeBytes > 0) {
      await updateDoc(doc(db, 'shops', shopId), {
        storageUsedBytes: increment(Math.round(output.sizeBytes)),
        updatedAt: serverTimestamp(),
      });
    }

    // Increment feature trial counter if requested
    if (countTrialUse) {
      const usageRef = doc(db, `shops/${shopId}/featureUsage`, output.toolKey);
      const usageSnap = await getDoc(usageRef);
      if (usageSnap.exists()) {
        await updateDoc(usageRef, {
          count: increment(1),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(usageRef, {
          shopId,
          toolKey: output.toolKey,
          count: 1,
          updatedAt: serverTimestamp(),
        });
      }
    }

    return payload as unknown as WorkOutput;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, outPath);
  }
}

export async function attachOutputToCustomer(
  shopId: string,
  outputId: string,
  customerId: string
) {
  const path = `shops/${shopId}/workOutputs/${outputId}`;
  try {
    await updateDoc(doc(db, `shops/${shopId}/workOutputs`, outputId), { customerId });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveShopCustomTemplate(
  shopId: string,
  userId: string,
  tpl: { name: string; categoryKey: string; layoutData: Record<string, unknown> }
): Promise<ShopTemplate> {
  const id = makeId('stpl');
  const path = `shops/${shopId}/shopTemplates/${id}`;
  try {
    const payload = {
      id,
      shopId,
      name: tpl.name,
      categoryKey: tpl.categoryKey,
      layoutData: tpl.layoutData,
      createdBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, `shops/${shopId}/shopTemplates`, id), payload);
    return payload as unknown as ShopTemplate;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitManualPayment(
  input: Omit<PaymentSubmission, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<PaymentSubmission> {
  const id = makeId('pay');
  const path = `payments/${id}`;
  try {
    const payload = {
      ...input,
      id,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'payments', id), payload);
    return payload as unknown as PaymentSubmission;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchShopPayments(ownerId: string): Promise<PaymentSubmission[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'payments'), where('ownerId', '==', ownerId), limit(40))
    );
    return snap.docs.map((d) => d.data() as PaymentSubmission);
  } catch {
    return [];
  }
}

export async function fetchShopNotices(shopId: string): Promise<Notice[]> {
  try {
    const [allSnap, shopSnap] = await Promise.all([
      getDocs(query(collection(db, 'notices'), where('shopId', '==', 'all'), limit(10))),
      getDocs(query(collection(db, 'notices'), where('shopId', '==', shopId), limit(10))),
    ]);
    return [...allSnap.docs, ...shopSnap.docs].map((d) => d.data() as Notice);
  } catch {
    return [];
  }
}

export async function writeActivityLog(
  actorId: string,
  actorEmail: string,
  action: string,
  target: string,
  detail: string
) {
  const id = makeId('log');
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      actorId,
      actorEmail,
      action,
      target,
      detail,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}
