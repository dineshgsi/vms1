// Generates simple sequential IDs like PO-2026-0001 by counting existing documents.
// Good enough for a small team's volume (a few hundred docs/year).
async function nextId(Model, fieldName, prefix) {
  const year = new Date().getFullYear();
  const count = await Model.countDocuments({
    [fieldName]: { $regex: `^${prefix}-${year}-` }
  });
  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}

async function nextVendorCode(Model) {
  const count = await Model.countDocuments({});
  return `VEN-${String(count + 1).padStart(4, '0')}`;
}

module.exports = { nextId, nextVendorCode };
