import { Listbox } from '@headlessui/react';
import { ChevronDownIcon } from '@heroicons/react/solid';
import cn from 'clsx';
import examples from 'libphonenumber-js/examples.mobile.json';
import { CountryCode, getExampleNumber, isSupportedCountry, isValidPhoneNumber } from 'libphonenumber-js/mobile';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import * as React from 'react';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { countries } from '../lib/countries';
import { verifyTokenCookie } from '../lib/jwt';

export async function getServerSideProps(context: GetServerSidePropsContext) {
  // If we're already logged in, just go to the dashboard
  const decodedToken = verifyTokenCookie(context);
  if (decodedToken) {
    return {
      redirect: {
        destination: '/dashboard',
        permanent: false,
      },
    };
  }

  return {
    props: {},
  };
}

export default function IndexPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [selectedCountry, setSeletedCountry] = React.useState(countries[0]);
  const [phoneNumber, setPhoneNumber] = React.useState('');
  const sanitizedNumber = phoneNumber.replace(/[^0-9]/g, '');
  const selectedCountryCode = selectedCountry.countryCode as CountryCode;
  const selectedCallingCode = selectedCountry.countryCallingCode;
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setTimeout(() => {
      inputRef.current.focus();
    }, 100);
  }, [selectedCountry]);

  const isValid = React.useMemo(() => {
    if (!sanitizedNumber) return false;

    return isValidPhoneNumber(`+${selectedCallingCode}${sanitizedNumber}`, selectedCountryCode);
  }, [sanitizedNumber, selectedCountryCode, selectedCallingCode]);

  const isDisabled = !isValid || isSubmitting;

  const placeholder = React.useMemo(() => {
    return isSupportedCountry(selectedCountryCode)
      ? getExampleNumber(selectedCountryCode, examples)?.formatNational()
      : getExampleNumber('US', examples).formatNational();
  }, [selectedCountryCode]);

  const onSubmit = async () => {
    if (isDisabled) return;

    setIsSubmitting(true);

    router.push(`/verify/${selectedCallingCode}${sanitizedNumber}`);

    setIsSubmitting(false);
  };

  return (
    <div className="flex flex-col items-center justify-center w-screen h-screen space-y-12 font-sans antialiased select-none">
      <Card
        emoji="🔑"
        title="Sign in with your mobile number"
        subtitle="You'll receive a unqiue Authmoji sequence to sign in"
      >
        <div className="relative mt-8 rounded-md shadow-sm w-72">
          <CountrySelect value={selectedCountry} onChange={setSeletedCountry} />

          <input
            ref={inputRef}
            type="tel"
            name="phone-number"
            id="phone-number"
            className={cn('block w-full py-4 pl-24 border-gray-300 appearance-none rounded-md focus:outline-none', {
              'border-green-500 focus:border-green-500 focus:ring-green-500': isValid,
              'focus:ring-indigo-500 focus:border-indigo-500': !isValid,
            })}
            placeholder={placeholder}
            value={phoneNumber}
            onChange={e => setPhoneNumber(e.currentTarget.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                onSubmit();
              }
            }}
          />
        </div>

        <Button className="mt-6" disabled={isDisabled} onClick={onSubmit}>
          {isSubmitting ? 'Sending...' : 'Submit'}
        </Button>
      </Card>
    </div>
  );
}

const CountrySelect = React.memo<{ value: typeof countries[0]; onChange(country: typeof countries[0]): void }>(
  ({ value, onChange }) => {
    return (
      <Listbox value={value} onChange={onChange}>
        <div className="absolute inset-y-0 left-0 flex items-center">
          <Listbox.Button className="relative h-full py-2 pl-3 text-left rounded-lg cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-opacity-75 focus-visible:ring-white focus-visible:ring-offset-orange-300 focus-visible:ring-offset-2 focus-visible:border-indigo-500">
            <span className="flex items-center truncate">
              <span className="text-xl">{value.flag}</span>
              <span className="block mx-1">+{value.countryCallingCode}</span>
              <ChevronDownIcon className="w-3 h-3 text-gray-400" aria-hidden="true" />
            </span>
          </Listbox.Button>
          <Listbox.Options className="absolute py-1 mt-1 overflow-auto text-base bg-white rounded-md shadow-lg w-60 max-h-60 ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
            {countries.map(country => (
              <Listbox.Option
                key={country.countryCode}
                className={({ active, selected }) =>
                  cn('cursor-default select-none relative py-2 pl-4 pr-4', {
                    'text-indigo-900 bg-indigo-100': active,
                    'text-indigo-900 bg-indigo-200': selected,
                  })
                }
                value={country}
              >
                <span className={cn('truncate flex items-center')}>
                  <span className="mr-1 text-xl">{country.flag}</span>
                  <span className="block truncate">{country.countryNameEn}</span>
                </span>
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </div>
      </Listbox>
    );
  },
);
