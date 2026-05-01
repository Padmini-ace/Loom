#!/usr/bin/perl
use strict;
use warnings;

# A Perl script to scan a log file for "ERROR" using Regex
# Usage: perl error_finder.pl <filename>

my $filename = $ARGV[0] or die "Usage: $0 <filename>\n";

open(my $fh, '<', $filename) or die "Could not open '$filename' $!\n";

print "--- LOG ANALYSIS (Perl) ---\n";
print "Scanning: $filename\n\n";

my $error_count = 0;
while (my $line = <$fh>) {
    # The Regex: find "ERROR" (case sensitive for this demo)
    if ($line =~ /ERROR/) {
        $error_count++;
        print "Line $.: $line";
    }
}

print "\nTotal Errors Found: $error_count\n";
print "Analysis Complete.\n";

close($fh);
