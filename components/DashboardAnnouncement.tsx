export function NoaaMeetingBrief() {
  return (
    <p className="leading-7 text-slate-700">
      On December 9, David Liu met with{" "}
      <a href="https://www.noaa.gov/our-people/leadership/dr-neil-jacobs-2025" className="font-semibold text-bay underline underline-offset-4">
        NOAA Administrator Dr. Neil Jacobs
      </a>
      , who also serves as Under Secretary of Commerce for Oceans and Atmosphere, to discuss the future of weather intelligence and communication.
    </p>
  );
}

export function DashboardAnnouncement() {
  return (
    <aside aria-label="Latest news" className="mx-auto mt-10 max-w-3xl sm:text-center">
      <h2 className="mb-2 text-xl font-bold text-ink">Latest news</h2>
      <NoaaMeetingBrief />
      <p className="mt-3 font-medium text-ink">We have some exciting things planned for HoCo Weather Channel. Stay tuned!</p>
    </aside>
  );
}
