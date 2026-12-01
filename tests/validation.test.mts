import {
  checkoutSchema,
  contactSchema,
  indianMobile,
  indianPincode,
  optionalEmail,
} from '@/lib/validation.ts';

let failures = 0;

function expect(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  got=${JSON.stringify(got)}`);
}

/* --- phone numbers, in the shapes people actually type them ------- */
for (const input of [
  '9876543210',
  '+91 98765 43210',
  '098765-43210',
  '91 9876543210',
]) {
  const r = indianMobile.safeParse(input);
  expect(`mobile "${input}"`, r.success ? r.data : null, '+919876543210');
}

for (const bad of ['1234567890', '5876543210', '98765', '', 'abcdefghij']) {
  const r = indianMobile.safeParse(bad);
  expect(`mobile rejects "${bad}"`, r.success, false);
}

/* --- PIN codes ----------------------------------------------------- */
expect('pincode 751024', indianPincode.safeParse('751024').success, true);
expect('pincode 051024 rejected', indianPincode.safeParse('051024').success, false);
expect('pincode 75102 rejected', indianPincode.safeParse('75102').success, false);

/* --- optional email ------------------------------------------------ */
expect('empty email allowed', optionalEmail.safeParse('').success, true);
expect('good email', optionalEmail.safeParse(' A@B.CO ').success, true);
expect(
  'good email normalised',
  optionalEmail.safeParse(' A@B.CO ').success
    ? optionalEmail.parse(' A@B.CO ')
    : null,
  'a@b.co',
);
expect('bad email rejected', optionalEmail.safeParse('not-an-email').success, false);

/* --- a whole checkout ---------------------------------------------- */
const good = checkoutSchema.safeParse({
  fullName: '  Riya Das ',
  phone: '+91 98765 43210',
  email: '',
  line1: '12 Janpath, Unit 3',
  line2: '',
  city: 'Bhubaneswar',
  state: 'Odisha',
  pincode: '751024',
  note: '',
});
expect('checkout accepts a real order', good.success, true);
if (good.success) {
  expect('  name trimmed', good.data.fullName, 'Riya Das');
  expect('  phone normalised', good.data.phone, '+919876543210');
}

expect(
  'checkout rejects an invented state',
  checkoutSchema.safeParse({
    fullName: 'Riya Das',
    phone: '9876543210',
    email: '',
    line1: '12 Janpath',
    line2: '',
    city: 'Bhubaneswar',
    state: 'Atlantis',
    pincode: '751024',
    note: '',
  }).success,
  false,
);

/* --- XSS payloads must be accepted AS TEXT, not rejected ----------- */
const xss = contactSchema.safeParse({
  name: '<script>alert(1)</script>',
  email: 'a@b.co',
  phone: '',
  topic: '',
  message: 'Hello <img src=x onerror=alert(1)> world, I have a question.',
});
expect('contact accepts markup as plain text', xss.success, true);
if (xss.success) {
  expect('  name kept verbatim', xss.data.name, '<script>alert(1)</script>');
}

console.log(failures === 0 ? '\nall passed' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
