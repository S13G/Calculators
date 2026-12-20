/* Number fields only ever hold a plain amount. Block the characters a number input still accepts but the
   calculators never expect ("e", "+", and "-" where the field has a minimum of zero or more), and clear a
   pasted value that is below the field's minimum. Capture phase, so this runs before the calculators read it. */
(() => {
  const isNumberField = (el) =>
    el instanceof HTMLInputElement && el.type === "number";
  const disallowsNegative = (el) => el.min !== "" && Number(el.min) >= 0;

  document.addEventListener(
    "keydown",
    (event) => {
      const el = event.target;
      if (!isNumberField(el) || event.ctrlKey || event.metaKey) return;
      const blockedKeys = disallowsNegative(el)
        ? ["e", "E", "+", "-"]
        : ["e", "E", "+"];
      if (blockedKeys.includes(event.key)) event.preventDefault();
    },
    true,
  );

  document.addEventListener(
    "input",
    (event) => {
      const el = event.target;
      if (!isNumberField(el) || el.value === "") return;
      if (disallowsNegative(el) && Number(el.value) < Number(el.min)) {
        el.value = "";
      }
    },
    true,
  );
})();
