import bcrypt from "bcryptjs";
import { Admin } from "../models/Admin.js";
import { Setting } from "../models/Setting.js";
import { Doctor } from "../models/Doctor.js";
import { DoctorAvailability } from "../models/DoctorAvailability.js";
import { Service } from "../models/Service.js";
import { LabPackage } from "../models/LabPackage.js";
import { InstagramReel } from "../models/InstagramReel.js";
import { ENV } from "../config/env.js";
import { getDefaultWeeklyOperatingHours } from "../utils/schedule.js";
import { getTodayDateStringIST } from "../utils/timezone.js";

function addDaysIST(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().split("T")[0];
}

/**
 * Ensures at least one base Settings document exists without overwriting edits.
 */
export async function ensureBaseSettings(): Promise<void> {
  const existing = await Setting.collection.findOne({});
  if (!existing) {
    await Setting.create({
      businessName: "Wellnex Medical Center",
      tagline: "Compassionate Care, Advanced Medicine",
      timezone: ENV.TIMEZONE || "Asia/Kolkata",
      operatingHours: getDefaultWeeklyOperatingHours(),
      about: {
        introduction:
          "Wellnex Medical Center is dedicated to delivering accessible healthcare, diagnostic accuracy, and patient-focused clinical care.",
        vision:
          "To be the most trusted community healthcare center recognized for medical ethics and diagnostic precision.",
        mission:
          "To provide compassionate outpatient consultations, clinical pharmacy guidance, and reliable diagnostic screening.",
        approach:
          "Combining experienced medical evaluation with preventive diagnostics and transparent patient communication.",
        images: [],
      },
      socialLinks: {
        facebook: "",
        instagram: "",
        youtube: "",
        linkedin: "",
      },
    });
    console.log("[Settings]: Base settings document initialized.");
  }
}

/**
 * Idempotent admin initialization strictly from environment variables.
 * Never hardcodes production credentials and never creates duplicate accounts.
 */
export async function seedAdminFromEnv(
  strictRequire: boolean = false,
): Promise<boolean> {
  const email = (ENV.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = ENV.ADMIN_PASSWORD || "";
  const name = (ENV.ADMIN_NAME || "Wellnex Administrator").trim();

  if (!email || !password) {
    const msg =
      "ADMIN_EMAIL and ADMIN_PASSWORD environment variables must be set before initializing the admin account.";
    if (strictRequire) {
      throw new Error(msg);
    }
    console.warn(`[Seed Admin]: Skipped (${msg})`);
    return false;
  }

  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters long.");
  }

  const existingByEmail = await Admin.findOne({ email });
  if (existingByEmail) {
    console.log(
      `[Seed Admin]: Admin account already exists for ${email}. Skipping to preserve existing record.`,
    );
    return false;
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  await Admin.create({
    name,
    email,
    passwordHash,
    role: "superadmin",
    isActive: true,
  });

  console.log(`[Seed Admin]: Initial administrator created (${email}).`);
  return true;
}

/**
 * Idempotent settings demonstration seed (creates only if missing, preserves production values).
 */
export async function seedSettings(): Promise<void> {
  const existing = await Setting.collection.findOne({});
  if (existing) {
    console.log(
      "[Seed Settings]: Settings document already exists. Preserving existing configuration.",
    );
    return;
  }

  await Setting.create({
    businessName: "Wellnex Medical Center",
    tagline: "Compassionate Care, Advanced Medicine",
    timezone: "Asia/Kolkata",
    phoneNumber: "+91 98765 43210",
    whatsappNumber: "919876543210",
    email: "contact@wellnexmedicalcenter.in",
    address:
      "Wellnex Medical Center, Main Health Avenue, City Center, Kerala, India",
    googleMapsUrl: "https://maps.google.com/?q=Wellnex+Medical+Center",
    googleMapsEmbedUrl: "",
    instagramUrl: "https://www.instagram.com/wellnexmedicalcenter",
    operatingHours: getDefaultWeeklyOperatingHours(),
    about: {
      introduction:
        "Wellnex Medical Center is a multi-specialty outpatient healthcare institution dedicated to diagnostic precision and patient-centered compassionate care.",
      vision:
        "To be the most trusted healthcare provider in the region, recognized for excellence in clinical outcomes and community wellness.",
      mission:
        "To deliver accessible, ethical, and high-quality healthcare backed by experienced medical practitioners, modern diagnostic technology, and patient empathy.",
      approach:
        "Holistic clinical evaluation, preventive health advocacy, accurate diagnostics, and seamless healthcare delivery tailored to each patient.",
      images: [],
    },
    pharmacyInfo: {
      introduction:
        "Our in-house pharmacy ensures availability of quality medications and clinical pharmacist guidance.",
      availability: "Extended Hours Availability",
      operatingHours: "08:00 AM - 10:00 PM",
      contactNumber: "+91 98765 43210",
      images: [],
    },
    labInfo: {
      introduction:
        "Automated diagnostic instrumentation supporting routine blood tests, biochemistry, and preventive health profiling.",
      operatingHours: "07:00 AM - 08:00 PM",
      images: [],
    },
    socialLinks: {
      facebook: "https://www.facebook.com/wellnexmedicalcenter",
      instagram: "https://www.instagram.com/wellnexmedicalcenter",
      youtube: "",
      linkedin: "",
    },
  });
  console.log("[Seed Settings]: Default settings created.");
}

/**
 * Idempotent seed for the 8 core medical center services.
 */
export async function seedServices(): Promise<void> {
  const initialServices = [
    {
      name: "OP Consultation",
      slug: "op-consultation",
      description:
        "Outpatient specialist and general physician consultations with structured appointment coordination and personalized care.",
      icon: "stethoscope",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "Pharmacy",
      slug: "pharmacy",
      description:
        "In-house dispensing pharmacy stocked with authentic quality medications and prescription verification support.",
      icon: "pill",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "Laboratory",
      slug: "laboratory",
      description:
        "Automated diagnostic pathology services covering biochemistry, hematology, thyroid, lipid, and preventive screenings.",
      icon: "flask",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "ECG",
      slug: "ecg",
      description:
        "Rapid 12-lead Electrocardiogram heart rhythm diagnostics evaluated promptly by qualified clinicians.",
      icon: "heart-pulse",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "Observation Beds",
      slug: "observation-beds",
      description:
        "Dedicated day-care observation beds for short-term clinical monitoring, IV hydration, and stabilization.",
      icon: "bed",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "Procedure Room",
      slug: "procedure-room",
      description:
        "Sterile minor surgical and dressing procedure room equipped for wound care, suturing, and outpatient procedures.",
      icon: "shield-plus",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "Clinical Pharmacist Service",
      slug: "clinical-pharmacist-service",
      description:
        "Dedicated medication therapy review, dosage counseling, and drug-interaction safety evaluation by clinical pharmacists.",
      icon: "clipboard-check",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
    {
      name: "Drug Information Service",
      slug: "drug-information-service",
      description:
        "Evidence-based guidance on medication safety, side effects, contraindications, and proper therapeutic adherence.",
      icon: "book-open",
      image: { url: "", publicId: "" },
      isPublished: true,
    },
  ];

  let inserted = 0;
  for (const svc of initialServices) {
    const res = await Service.updateOne(
      { slug: svc.slug },
      { $setOnInsert: svc },
      { upsert: true },
    );
    if (res.upsertedCount > 0) inserted++;
  }
  console.log(
    `[Seed Services]: Verified ${initialServices.length} services (${inserted} newly inserted).`,
  );
}

/**
 * Idempotent seed for demonstration doctors and availability states.
 * Clearly identified as sample demonstration records.
 */
export async function seedDoctorsAndAvailability(): Promise<void> {
  const doctors = [
    {
      name: "Dr. Fathima Febin",
      slug: "dr-fathima-febin",
      qualifications: "MBBS",
      specialization: "General Practitioner",
      experience: "Not specified",
      registrationNumber: "112347",
      description:
        "General Practitioner providing general medical consultations. Consultation available every day.",
      image: { url: "", publicId: "" },
      consultationSchedule: {
        monday: { isAvailable: true, startTime: "", endTime: "" },
        tuesday: { isAvailable: true, startTime: "", endTime: "" },
        wednesday: { isAvailable: true, startTime: "", endTime: "" },
        thursday: { isAvailable: true, startTime: "", endTime: "" },
        friday: { isAvailable: true, startTime: "", endTime: "" },
        saturday: { isAvailable: true, startTime: "", endTime: "" },
        sunday: { isAvailable: true, startTime: "", endTime: "" },
      },
      whatsappNumber: "",
      isPublished: true,
    },

    {
      name: "Dr. Athul Prakash",
      slug: "dr-athul-prakash",
      qualifications: "MBBS (AIIMS), MD Pediatrics (PGIMER)",
      specialization: "Consultant Pediatrician",
      experience: "Not specified",
      registrationNumber: "74760",
      description:
        "Consultant Pediatrician specializing in child healthcare. Consultation timing: 7:30 AM to 8:30 AM. Consultation days need confirmation.",
      image: { url: "", publicId: "" },
      consultationSchedule: {
        monday: { isAvailable: false, startTime: "", endTime: "" },
        tuesday: { isAvailable: false, startTime: "", endTime: "" },
        wednesday: { isAvailable: false, startTime: "", endTime: "" },
        thursday: { isAvailable: false, startTime: "", endTime: "" },
        friday: { isAvailable: false, startTime: "", endTime: "" },
        saturday: { isAvailable: false, startTime: "", endTime: "" },
        sunday: { isAvailable: false, startTime: "", endTime: "" },
      },
      whatsappNumber: "",
      isPublished: true,
    },

    {
      name: "Dr. Muhammed Shamseeer C",
      slug: "dr-muhammed-shamseeer-c",
      qualifications: "MBBS, DNB Ortho, FJIR, FIAS",
      specialization: "Orthopaedics, Arthroplasty and Arthroscopy",
      experience: "Not specified",
      registrationNumber: "87025",
      description:
        "Orthopaedic specialist with fellowship in Arthroplasty and Arthroscopy. Assistant Professor at PKDAS Hospital. Consultation: Monday, 5:30 PM to 6:30 PM.",
      image: { url: "", publicId: "" },
      consultationSchedule: {
        monday: { isAvailable: true, startTime: "17:30", endTime: "18:30" },
        tuesday: { isAvailable: false, startTime: "", endTime: "" },
        wednesday: { isAvailable: false, startTime: "", endTime: "" },
        thursday: { isAvailable: false, startTime: "", endTime: "" },
        friday: { isAvailable: false, startTime: "", endTime: "" },
        saturday: { isAvailable: false, startTime: "", endTime: "" },
        sunday: { isAvailable: false, startTime: "", endTime: "" },
      },
      whatsappNumber: "",
      isPublished: true,
    },

    {
      name: "Dr. Adhila Shad",
      slug: "dr-adhila-shad",
      qualifications: "MBBS, DNB Family Medicine",
      specialization:
        "Family Medicine, Diabetes, Hypertension and Thyroid Disease Management",
      experience: "Not specified",
      registrationNumber: "75921",
      description:
        "Family Medicine specialist in Diabetes, Hypertension and Thyroid Disease Management. Consultation: Wednesday and Friday, 4:30 PM to 5:30 PM.",
      image: { url: "", publicId: "" },
      consultationSchedule: {
        monday: { isAvailable: false, startTime: "", endTime: "" },
        tuesday: { isAvailable: false, startTime: "", endTime: "" },
        wednesday: { isAvailable: true, startTime: "16:30", endTime: "17:30" },
        thursday: { isAvailable: false, startTime: "", endTime: "" },
        friday: { isAvailable: true, startTime: "16:30", endTime: "17:30" },
        saturday: { isAvailable: false, startTime: "", endTime: "" },
        sunday: { isAvailable: false, startTime: "", endTime: "" },
      },
      whatsappNumber: "",
      isPublished: true,
    },
  ];

  let insertedDocs = 0;
  let updatedDocs = 0;

  for (const doc of doctors) {
    const existing = await Doctor.findOne({ slug: doc.slug });

    if (existing) {
      await Doctor.updateOne({ _id: existing._id }, { $set: doc });

      updatedDocs++;
    } else {
      await Doctor.create(doc);
      insertedDocs++;
    }
  }

  console.log(
    `[Seed Doctors]: ${doctors.length} actual doctors verified. ` +
      `${insertedDocs} inserted, ${updatedDocs} updated.`,
  );

  // No artificial availability records are seeded.
  // Recurring consultation schedules are stored in each doctor profile.

  console.log(
    "[Seed Availability]: Demo availability records removed from seed configuration.",
  );
}

/**
 * Idempotent seed for demonstration Lab Packages.
 */

export async function seedLabPackages(): Promise<void> {
  // Remove old demo packages
  const demoSlugs = [
    "mini-health-package-demo",
    "regular-health-package-demo",
    "complete-health-checkup-demo",
    "diabetic-care-package-demo",
  ];

  await LabPackage.deleteMany({
    slug: { $in: demoSlugs },
  });

  const packages = [
    {
      name: "Mini Health Package",
      slug: "mini-health-package",
      description:
        "An affordable basic health screening package covering blood sugar, cholesterol, kidney function, hemoglobin and blood pressure.",
      price: 199,
      offerPrice: null,
      tests: [
        "Blood Sugar",
        "Total Cholesterol",
        "Creatinine",
        "Hb (Hemoglobin)",
        "Blood Pressure",
      ],
      image: { url: "", publicId: "" },
      isPublished: true,
    },

    {
      name: "Diabetic Package",
      slug: "diabetic-package",
      description:
        "A diabetes monitoring package covering fasting and post-meal blood sugar, HbA1c, kidney function and urine examination, along with doctor consultation.",
      price: 449,
      offerPrice: null,
      tests: [
        "FBS (Fasting Blood Sugar)",
        "PPBS (Postprandial Blood Sugar)",
        "HbA1c",
        "Creatinine",
        "Urine Routine",
        "Doctor Consultation",
      ],
      image: { url: "", publicId: "" },
      isPublished: true,
    },

    {
      name: "Regular Health Package",
      slug: "regular-health-package",
      description:
        "A routine health screening package covering complete blood count, cholesterol, liver enzymes, kidney function, blood sugar and urine examination.",
      price: 499,
      offerPrice: null,
      tests: [
        "CBC (Complete Blood Count)",
        "Total Cholesterol",
        "SGOT - SGPT",
        "Creatinine",
        "FBS - PPBS",
        "Urine Routine",
        "BP (Blood Pressure)",
      ],
      image: { url: "", publicId: "" },
      isPublished: true,
    },

    {
      name: "Gym Package",
      slug: "gym-package",
      description:
        "A fitness-oriented health screening package covering cardiac assessment, vitamin D, kidney function, cholesterol, blood sugar, thyroid function, protein and hemoglobin.",
      price: 999,
      offerPrice: null,
      tests: [
        "ECG",
        "Vitamin D",
        "Creatinine",
        "Total Cholesterol",
        "RBS (Random Blood Sugar)",
        "TSH",
        "Total Protein",
        "Hb (Hemoglobin)",
      ],
      image: { url: "", publicId: "" },
      isPublished: true,
    },

    {
      name: "Cardiology Package",
      slug: "cardiology-package",
      description:
        "A cardiac health screening package covering ECG, blood pressure, lipid profile, liver function, random blood sugar and doctor consultation.",
      price: 549,
      offerPrice: null,
      tests: [
        "ECG",
        "Blood Pressure",
        "Lipid Profile",
        "LFT (Liver Function Test)",
        "RBS (Random Blood Sugar)",
        "Doctor Consultation",
      ],
      image: { url: "", publicId: "" },
      isPublished: true,
    },

    {
      name: "Orthopaedics Package",
      slug: "orthopaedics-package",
      description:
        "A bone and joint health screening package covering inflammation markers, uric acid, rheumatoid factor and calcium levels.",
      price: 499,
      offerPrice: null,
      tests: ["ESR", "Uric Acid", "RA Factor", "Calcium"],
      image: { url: "", publicId: "" },
      isPublished: true,
    },

    {
      name: "Complete Health Checkup",
      slug: "complete-health-checkup",
      description:
        "A comprehensive health screening package covering blood count, liver and kidney function, blood sugar, lipid profile, blood pressure, thyroid function, urine examination, ECG, ESR and doctor consultation.",
      price: 999,
      offerPrice: null,
      tests: [
        "CBC (Complete Blood Count)",
        "LFT (Liver Function Test)",
        "RFT (Renal Function Test)",
        "FBS - PPBS",
        "Lipid Profile",
        "BP (Blood Pressure)",
        "TSH",
        "Urine Routine",
        "ECG",
        "ESR",
        "Doctor Consultation",
      ],
      image: { url: "", publicId: "" },
      isPublished: true,
    },
  ];

  let inserted = 0;
  let updated = 0;

  for (const pkg of packages) {
    const existing = await LabPackage.findOne({
      slug: pkg.slug,
    });

    if (existing) {
      await LabPackage.updateOne({ _id: existing._id }, { $set: pkg });
      updated++;
    } else {
      await LabPackage.create(pkg);
      inserted++;
    }
  }

  console.log(
    `[Seed Packages]: Verified ${packages.length} actual packages. ` +
      `${inserted} inserted, ${updated} updated.`,
  );
}

/**
 * Idempotent seed for demonstration Instagram Reels.
 */
export async function seedInstagramReels(): Promise<void> {
  const demoReels = [
    {
      instagramUrl: "https://www.instagram.com/reel/example_wellnex_demo_1/",
      title: "Example Reel: Importance of Preventive Blood Screenings",
      caption:
        "Sample demonstration Instagram reel entry. Replace with an actual Wellnex Medical Center reel URL from Admin.",
      thumbnail: "",
      isPublished: true,
    },
    {
      instagramUrl: "https://www.instagram.com/reel/example_wellnex_demo_2/",
      title:
        "Example Reel: Understanding Medication Safety with Our Clinical Pharmacist",
      caption:
        "Sample demonstration Instagram reel entry. Replace with an actual Wellnex Medical Center reel URL from Admin.",
      thumbnail: "",
      isPublished: true,
    },
  ];

  let inserted = 0;
  for (const reel of demoReels) {
    const res = await InstagramReel.updateOne(
      { instagramUrl: reel.instagramUrl },
      { $setOnInsert: reel },
      { upsert: true },
    );
    if (res.upsertedCount > 0) inserted++;
  }
  console.log(
    `[Seed Reels]: Verified ${demoReels.length} example reels (${inserted} newly inserted).`,
  );
}

export async function seedAllDevelopmentData(): Promise<void> {
  await seedAdminFromEnv(false);
  await seedSettings();
  await seedServices();
  await seedDoctorsAndAvailability();
  await seedLabPackages();
  await seedInstagramReels();
}
