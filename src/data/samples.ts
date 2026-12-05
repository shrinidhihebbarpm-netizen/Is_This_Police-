export interface SampleCall {
  readonly id: string;
  readonly label: string;
  readonly transcript: string;
}

/**
 * Three realistic Indian fraud call samples requested for instant one-tap testing.
 */
export const SAMPLE_CALLS: readonly SampleCall[] = [
  {
    id: 'courier',
    label: 'Courier drugs call',
    transcript:
      'Hello, I am calling from FedEx customs desk Mumbai. A parcel sent using your Aadhaar number to Taiwan has been seized because it contains 5 expired passports and MDMA drugs. Do not disconnect. I am transferring your call right now to Mumbai Police Cyber Crime branch to file an FIR.',
  },
  {
    id: 'cbi',
    label: 'CBI video call',
    transcript:
      'I am Inspector Vikram from CBI Narcotics on this WhatsApp video call. Look at my uniform and this Supreme Court arrest warrant with your name. Your Aadhaar is linked to a money laundering case. You are under digital arrest right now. Lock your door, do not tell anyone in your family, stay on video call, and transfer Rs 2,50,000 to the RBI safe account for verification. It will be refunded after verification.',
  },
  {
    id: 'kyc',
    label: 'Bank KYC call',
    transcript:
      'Sir, your SBI bank account and SIM card will be blocked in 2 hours because your KYC is expired. Please install AnyDesk app from Play Store right now and share the 6-digit OTP that just came to your phone so we can verify your account immediately.',
  },
];
