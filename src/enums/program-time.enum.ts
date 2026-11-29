/** How an event's time is shown in the programme */
export enum ProgrammeTimeEnum {
  RANGE = 'range', // "8:40 - 17:20" (the default)
  START = 'start', // "20:30"
  NONE = 'none', // no time
  CUSTOM = 'custom', // the typed text
}