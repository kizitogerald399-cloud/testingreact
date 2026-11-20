export function getPasswordRequirements(password) {
  const requirements = {
    capitalLetter: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    specialCharacter: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    minLength: password.length >= 10,
  };

  return {
    ...requirements,
    isValid: Object.values(requirements).every(Boolean),
  };
}

export function isPasswordValid(password) {
  return getPasswordRequirements(password).isValid;
}
