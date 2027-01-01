function normalizeStaffInput(body) {
  const { fullName, email, phoneNumber, role, address, gender, dateOfBirth } = body;
  return {
    fullName: typeof fullName === 'string' ? fullName.trim() : '',
    email: typeof email === 'string' ? email.trim().toLowerCase() : '',
    phoneNumber: typeof phoneNumber === 'string' ? phoneNumber.trim() : '',
    role: typeof role === 'string' ? role.trim() : '',
    address: typeof address === 'string' ? address.trim() : '',
    gender: typeof gender === 'string' ? gender.trim() : '',
    dateOfBirth: typeof dateOfBirth === 'string' ? dateOfBirth.trim() : '',
  };
}

function validateStaffInput(body) {
  const normalizedStaff = normalizeStaffInput(body || {});
  if (
    !normalizedStaff.fullName ||
    !normalizedStaff.email ||
    !normalizedStaff.phoneNumber ||
    !normalizedStaff.role ||
    !normalizedStaff.dateOfBirth
  ) {
    return { error: 'Enter valid values for all required staff fields.' };
  }
  return { staff: normalizedStaff };
}

function isValidStaffId(staffId) {
  return Number.isInteger(Number(staffId)) && staffId > 0;
}

module.exports = { normalizeStaffInput, validateStaffInput, isValidStaffId };
