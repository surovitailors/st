import { isValidPhone, normalizePhone } from "../js/utils.js";
console.log("01721458751:", isValidPhone("01721458751"));
console.log("০১৭১২৩৪৫৬৭৮:", isValidPhone("০১৭১২৩৪৫৬৭৮"));
console.log("01712-345678:", isValidPhone("01712-345678"));
console.log("+8801712345678:", isValidPhone("+8801712345678"));
console.log("01234567890:", isValidPhone("01234567890"));
console.log("0170000000 (10 digits):", isValidPhone("0170000000"));
console.log("empty string:", isValidPhone(""));
console.log("undefined:", isValidPhone(undefined));
