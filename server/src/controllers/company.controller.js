import { getInvoiceSettings } from '../services/invoice.service.js';

export async function getCompanyProfile(req, res) {
  const settings = await getInvoiceSettings();
  res.json({ success: true, data: {
    companyName: settings.companyName,
    logoUrl: settings.logoUrl,
    addressLines: settings.addressLines,
    city: settings.city,
    state: settings.state,
    postalCode: settings.postalCode,
    gstin: settings.gstin,
    udyamNumber: settings.udyamNumber,
    website: settings.website,
    email: settings.email,
    phoneNumbers: settings.phoneNumbers
  }});
}
