import { getPasswordRequirements } from './passwordRules';

export function PasswordValidation({ password, showError }) {
  const { capitalLetter, number, specialCharacter, minLength, isValid } =
    getPasswordRequirements(password);

  return (
    <div className="mb-6">
      <ul className="space-y-1 text-xs italic text-gray-200/80">
        <li><input type="checkbox" checked={capitalLetter} readOnly className="mr-2 accent-blue-900" />At least one capital letter</li>
        <li><input type="checkbox" checked={number} readOnly className="mr-2 accent-blue-900" />At least one number</li>
        <li><input type="checkbox" checked={specialCharacter} readOnly className="mr-2 accent-blue-900" />At least one special character</li>
        <li><input type="checkbox" checked={minLength} readOnly className="mr-2 accent-blue-900" />At least 10 characters long</li>
      </ul>

      {showError && !isValid && (
        <p role="alert" className="mt-2 text-sm text-red-100">
          Password does not meet all the requirements.
        </p>
      )}
    </div>
  );
}