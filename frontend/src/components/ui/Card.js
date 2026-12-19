// The white panel of the auth pages. The three sizes are the widths in the designs.
const SIZES = {
  sm: "min-w-0 max-w-[480px] flex-none basis-[480px] gap-5", // login, register
  md: "max-w-[500px] gap-[22px]", // verify
  lg: "max-w-[560px] gap-[22px]", // forgot password
};

export default function Card({ size = "sm", children }) {
  return (
    <section className={`flex w-full flex-col rounded-auth border border-line bg-surface p-6 shadow-raised sm:p-10 ${SIZES[size]}`}>
      {children}
    </section>
  );
}
